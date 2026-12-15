import { isNil } from 'es-toolkit';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { POLICY, PROJECT_DIR } from '../../constants';
import {
  type Change,
  type PolicyEntry,
  type World,
} from '../../types';
import { isRemovable, matches } from '../../utils/patternUtils';

const policyOf = (local: string): PolicyEntry | undefined => {
  return POLICY
    .find(({ pattern }) => {
      return matches(local, pattern);
    });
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
  const entry = policyOf(local);

  if (entry?.kind === 'birth-only') {
    return null;
  }

  if (entry === undefined || entry.kind === 'ask-backup') {
    const conflict: Change = {
      kind: 'conflict',
      path,
      content,
      needsApproval: true,
    };

    return conflict;
  }

  const next = entry.kind === 'merged' ? entry.merge(current, content, path) : content;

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

// A file of ours that this Tree does not write: the agent was dropped, or the rule holds for no project now.
const removalsOf = (tree: Tree, world: World): Change[] => {
  const written = tree.writes
    .map(({ path }) => {
      return path;
    });
  const paths = new Set(written);

  const found = [...world.keys()];

  return found
    .filter((path) => {
      return isRemovable(path) && !paths.has(path);
    })
    .map((path) => {
      const removal: Change = {
        kind: 'remove',
        path,
        needsApproval: false,
      };

      return removal;
    });
};

export const changesRun = (tree: Tree, world: World): Change[] => {
  assertOnce(tree);

  const written = tree.writes
    .map((write) => {
      return changeOf(write, world);
    })
    .filter((change) => {
      return change !== null;
    });
  const removals = removalsOf(tree, world);
  const changes = [...written, ...removals];

  return changes;
};
