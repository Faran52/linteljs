import { isNil } from 'es-toolkit';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import {
  MERGES,
  POLICY,
  PROJECT_DIR,
} from '../../constants';
import {
  type Change,
  type PolicyKind,
  type World,
} from '../../types';

const matches = (path: string, pattern: string): boolean => {
  if (pattern.endsWith('/**')) {
    const prefix = pattern.replace(/\*\*$/u, '');

    return path.startsWith(prefix);
  }

  const source = pattern
    .split('*')
    .map((part) => {
      return RegExp.escape(part);
    })
    .join('[^/]*');
  const glob = new RegExp(`^${source}$`, 'u');

  return glob.test(path);
};

const policyOf = (local: string): PolicyKind => {
  const entry = POLICY
    .find(({ pattern }) => {
      return matches(local, pattern);
    });

  return entry?.kind ?? 'ask-backup';
};

const mergedOf = (local: string, path: string, current: string, content: string): string => {
  const merge = MERGES[local];

  if (merge === undefined) {
    throw new TypeError(`No merge for the merged path ${path}`);
  }

  return merge(current, content);
};

const changeOf = (write: TreeWrite, world: World): Change | null => {
  const { path, content } = write;
  const current = world.get(path);

  if (isNil(current)) {
    const created: Change = {
      kind: 'create',
      path,
      content,
      needsApproval: false,
    };

    return created;
  }

  if (current === content) {
    return null;
  }

  const local = path.replace(PROJECT_DIR, '');
  const kind = policyOf(local);

  if (kind === 'birth-only') {
    return null;
  }

  if (kind === 'ask-backup') {
    const conflict: Change = {
      kind: 'conflict',
      path,
      content,
      needsApproval: true,
    };

    return conflict;
  }

  const next = kind === 'merged' ? mergedOf(local, path, current, content) : content;

  if (next === current) {
    return null;
  }

  const updated: Change = {
    kind: 'update',
    path,
    content: next,
    needsApproval: false,
  };

  return updated;
};

const assertOnce = (tree: Tree): void => {
  const seen = new Set<string>();

  for (const { path } of tree.writes) {
    if (seen.has(path)) {
      throw new TypeError(`The Tree writes ${path} twice`);
    }

    seen.add(path);
  }
};

export const changesRun = (tree: Tree, world: World): Change[] => {
  assertOnce(tree);

  return tree.writes
    .map((write) => {
      return changeOf(write, world);
    })
    .filter((change) => {
      return change !== null;
    });
};
