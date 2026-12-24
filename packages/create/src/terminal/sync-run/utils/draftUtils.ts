import { posix } from 'node:path';

import { isString, uniq } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { bunCatalogMerge } from '@reconcile/merge/bun-catalog/bunCatalogMerge';
import { pnpmCatalogMerge } from '@reconcile/merge/pnpm-catalog/pnpmCatalogMerge';
import { rangesMerge } from '@reconcile/merge/ranges/rangesMerge';
import { lintConfigsReader } from '@reconcile/read/lint-configs/lintConfigsReader';
import { bunCatalogRun } from '@reconcile/run/bun-catalog/bunCatalogRun';
import { dependenciesRun } from '@reconcile/run/dependencies/dependenciesRun';
import { lintConfigRun } from '@reconcile/run/lint-config/lintConfigRun';
import { pnpmCatalogRun } from '@reconcile/run/pnpm-catalog/pnpmCatalogRun';
import {
  type DependencyMoves,
  type RangeMove,
  type World,
  type WrittenChange,
} from '@reconcile/types';

import { type Tree, type TreeWrite } from '../../../verify/constants';

type MovesMerge = (text: string, moves: readonly RangeMove[], path: string) => string;

interface RangeField {
  readonly file: string;
  readonly run: (planned: string, current: string, path: string) => DependencyMoves;
  readonly merge: MovesMerge;
}

// The moves for one place that holds ranges.
export interface RangeDraft extends DependencyMoves {
  readonly path: string;
  // The file as it is on disk.
  readonly text: string;
  readonly merge: MovesMerge;
}

// What a sync offers in one directory: the root's or a project's.
export interface Draft {
  readonly dir: string;
  readonly ranges: readonly RangeDraft[];
  readonly lintConfig: readonly WrittenChange[];
}

// Only the root of a monorepo is planned with a catalog.
const RANGE_FIELDS: readonly RangeField[] = [
  {
    file: 'package.json',
    run: dependenciesRun,
    merge: rangesMerge,
  },
  {
    file: 'package.json',
    run: bunCatalogRun,
    merge: bunCatalogMerge,
  },
  {
    file: 'pnpm-workspace.yaml',
    run: pnpmCatalogRun,
    merge: pnpmCatalogMerge,
  },
];

const plannedAt = (tree: Tree, dir: string, name: string): TreeWrite | undefined => {
  return tree.writes
    .find(({ path }) => {
      return path === posix.join(dir, name);
    });
};

const rangeDraftsOf = (tree: Tree, world: World, dir: string): RangeDraft[] => {
  const drafts: RangeDraft[] = [];

  for (const {
    file,
    run,
    merge,
  } of RANGE_FIELDS) {
    const planned = plannedAt(tree, dir, file);

    if (planned === undefined) {
      continue;
    }

    const { path, content } = planned;
    const text = world.get(path);

    if (!isString(text)) {
      continue;
    }

    const { upgrades, peers } = run(textOf(content), text, path);

    if (upgrades.length > 0 || peers.length > 0) {
      drafts.push({
        path,
        text,
        merge,
        upgrades,
        peers,
      });
    }
  }

  return drafts;
};

const draftOf = async (tree: Tree, world: World, root: string, dir: string): Promise<Draft> => {
  const lintWrite = plannedAt(tree, dir, 'eslint.config.ts');
  const found = await lintConfigsReader(root, dir);
  const draft: Draft = {
    dir,
    ranges: rangeDraftsOf(tree, world, dir),
    lintConfig: lintWrite === undefined ? [] : lintConfigRun(lintWrite, found),
  };

  return draft;
};

// Every project's in config order, then the root's.
export const draftsOf = async (tree: Tree, world: World, root: string): Promise<Draft[]> => {
  const projectDirs = tree.projects
    .map(({ dir }) => {
      return dir;
    });
  const drafts = uniq([...projectDirs, '.'])
    .map(async (dir) => {
      return await draftOf(tree, world, root, dir);
    });

  return await Promise.all(drafts);
};

export const isSettled = ({ ranges, lintConfig }: Draft): boolean => {
  return ranges.length === 0 && lintConfig.length === 0;
};
