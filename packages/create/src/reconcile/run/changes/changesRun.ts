import { posix } from 'node:path';

import {
  isEqual,
  isNil,
  isString,
} from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { AGENTS_IMPORT } from '@assemble/write/claude-md/constants';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import {
  POLICY,
  PROJECT_DIR,
  STRIPPED,
} from '../../constants';
import {
  type Change,
  type PolicyEntry,
  type Strip,
  type World,
} from '../../types';
import { isRemovable, matches } from '../../utils/patternUtils';
import { SOURCE } from '../tsconfig/constants';

const policyOf = (local: string, policy: readonly PolicyEntry[]): PolicyEntry | undefined => {
  return policy
    .find(({ pattern }) => {
      return matches(local, pattern);
    });
};

export const isBirthOnly = (path: string): boolean => {
  const local = path.replace(PROJECT_DIR, '');

  return policyOf(local, POLICY)?.kind === 'birth-only';
};

// A starter file the project may have made its own. A tsconfig adapted to the project is no starter's.
export const isStarter = ({ path, source }: TreeWrite): boolean => {
  return source !== SOURCE && isBirthOnly(path);
};

const changeOf = (write: TreeWrite, world: World, policy: readonly PolicyEntry[]): Change | null => {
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

  if (isEqual(current, content) || isStarter(write)) {
    return null;
  }

  const local = path.replace(PROJECT_DIR, '');
  const entry = policyOf(local, policy);

  // A merge would write back what decoding lost of a file that is not UTF-8.
  const merged = entry?.kind === 'merged' && isString(current)
    ? entry.merge(current, textOf(content), path)
    : null;
  const next = entry?.kind === 'owned' ? content : merged;

  if (next === null) {
    const conflict: Change = {
      kind: 'conflict',
      path,
      content,
      needsApproval: true,
    };

    return conflict;
  }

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

const removalOf = (path: string): Change => {
  const removal: Change = {
    kind: 'remove',
    path,
    needsApproval: false,
  };

  return removal;
};

const strippedOf = (path: string, current: string, strip: Strip): Change | null => {
  // Each entry of ours names linteljs, and a file that never does may be one its merge would refuse to read.
  if (!current.includes('linteljs')) {
    return null;
  }

  const content = strip(current, path);

  if (content === null) {
    return removalOf(path);
  }

  if (content === current) {
    return null;
  }

  const updated: Change = {
    kind: 'update',
    path,
    content,
    needsApproval: false,
  };

  return updated;
};

// Our entries in the merged file of a dropped agent. The root AGENTS.md is written while any agent is left, so its
// absence is what frees a project's own of the block.
const stripsOf = (paths: ReadonlySet<string>, world: World): Change[] => {
  const files = [...world];

  return files
    .map(([path, current]) => {
      const local = path.replace(PROJECT_DIR, '');
      const entry = STRIPPED
        .find((stripped) => {
          return stripped.path === local;
        });
      const isStale = entry !== undefined && !paths.has(local) && !paths.has(path);

      return isStale && isString(current) ? strippedOf(path, current, entry.strip) : null;
    })
    .filter((change) => {
      return change !== null;
    });
};

// A CLAUDE.md that says nothing but the import of an AGENTS.md this run deletes.
const importsOf = (strips: readonly Change[], world: World): Change[] => {
  return strips
    .filter(({ kind, path }) => {
      return kind === 'remove' && posix.basename(path) === 'AGENTS.md';
    })
    .map(({ path }) => {
      const dir = posix.dirname(path);

      return posix.join(dir, 'CLAUDE.md');
    })
    .filter((path) => {
      const text = world.get(path);

      return isString(text) && text.trim() === AGENTS_IMPORT;
    })
    .map(removalOf);
};

// A file of ours that this Tree does not write: the agent was dropped, or the rule holds for no project now.
const removalsOf = (paths: ReadonlySet<string>, world: World): Change[] => {
  const found = [...world.keys()];

  return found
    .filter((path) => {
      return isRemovable(path) && !paths.has(path);
    })
    .map(removalOf);
};

export const changesRun = (tree: Tree, world: World, policy: readonly PolicyEntry[] = POLICY): Change[] => {
  assertOnce(tree);

  const written = tree.writes
    .map((write) => {
      return changeOf(write, world, policy);
    })
    .filter((change) => {
      return change !== null;
    });
  const writtenPaths = tree.writes
    .map(({ path }) => {
      return path;
    });
  const paths = new Set(writtenPaths);
  const strips = stripsOf(paths, world);
  const imports = importsOf(strips, world);
  const removals = removalsOf(paths, world);
  const changes = [
    ...written,
    ...strips,
    ...imports,
    ...removals,
  ];

  return changes;
};
