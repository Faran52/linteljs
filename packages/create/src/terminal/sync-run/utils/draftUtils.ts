import { posix } from 'node:path';

import { isString, uniq } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { isShare } from '@assemble/utils/shareUtils';
import { catalogMerge } from '@reconcile/merge/catalog/catalogMerge';
import { rangesMerge } from '@reconcile/merge/ranges/rangesMerge';
import { lintConfigsReader } from '@reconcile/read/lint-configs/lintConfigsReader';
import { catalogRun } from '@reconcile/run/catalog/catalogRun';
import { dependenciesRun, plannedRangesIn } from '@reconcile/run/dependencies/dependenciesRun';
import { lintConfigRun } from '@reconcile/run/lint-config/lintConfigRun';
import {
  type DependencyMoves,
  type RangeMove,
  type World,
  type WrittenChange,
} from '@reconcile/types';
import {
  catalogEntriesIn,
  catalogNamed,
  catalogsIn,
} from '@reconcile/utils/catalogUtils';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { manifestIn } from '../../utils/manifestUtils';

type MovesMerge = (text: string, moves: readonly RangeMove[], path: string) => string;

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

interface CatalogFile {
  readonly path: string;
  // Planned for the manager that reads its catalogs from that path alone.
  readonly settings: string;
}

const CATALOG_FILES: readonly CatalogFile[] = [
  {
    path: 'package.json',
    settings: 'bunfig.toml',
  },
  {
    path: 'pnpm-workspace.yaml',
    settings: 'pnpm-workspace.yaml',
  },
  {
    path: '.yarnrc.yml',
    settings: '.yarnrc.yml',
  },
];

const plannedAt = (tree: Tree, path: string): TreeWrite | undefined => {
  return tree.writes
    .find((write) => {
      return write.path === path;
    });
};

const dirsOf = ({ projects }: Tree): string[] => {
  const projectDirs = projects
    .map(({ dir }) => {
      return dir;
    });

  return uniq([...projectDirs, '.']);
};

const manifestPathsOf = (tree: Tree): string[] => {
  return dirsOf(tree)
    .map((dir) => {
      return posix.join(dir, 'package.json');
    });
};

const isOffering = ({ upgrades, peers }: RangeDraft): boolean => {
  return upgrades.length > 0 || peers.length > 0;
};

const manifestDraftsOf = (tree: Tree, world: World, dir: string): RangeDraft[] => {
  const path = posix.join(dir, 'package.json');
  const planned = plannedAt(tree, path);
  const text = world.get(path);

  if (planned === undefined || !isString(text)) {
    return [];
  }

  const ours = textOf(planned.content);
  const catalogs = catalogsIn(world);
  const draft: RangeDraft = {
    path,
    text,
    merge: rangesMerge,
    ...dependenciesRun(ours, text, path, catalogs),
  };

  const drafts = [draft];

  return drafts.filter(isOffering);
};

// The root's catalogs hold the ranges of every manifest.
const catalogDraftsOf = (tree: Tree, world: World): RangeDraft[] => {
  const manifests = manifestPathsOf(tree);
  const offered = manifests
    .flatMap((path) => {
      const planned = plannedAt(tree, path);
      const ours = textOf(planned?.content);
      const ranges = ours === '' ? [] : [...plannedRangesIn(ours, path)];

      return ranges;
    });
  const shared = new Map(offered);
  const taken = manifests
    .map((path) => {
      return manifestIn(world, path);
    });

  const isTaken = (name: string, catalog: string): boolean => {
    return taken
      .some(({ dependencies, devDependencies }) => {
        const fields = [dependencies, devDependencies];

        return fields
          .some((field) => {
            return isShare(field) && catalogNamed(field[name]) === catalog;
          });
      });
  };

  return CATALOG_FILES
    .filter(({ settings }) => {
      return plannedAt(tree, settings) !== undefined;
    })
    .map(({ path }) => {
      const text = textOf(world.get(path));
      const entries = catalogEntriesIn(text, path);
      const draft: RangeDraft = {
        path,
        text,
        merge: catalogMerge,
        ...catalogRun(shared, entries, isTaken),
      };

      return draft;
    })
    .filter(isOffering);
};

const draftOf = async (tree: Tree, world: World, root: string, dir: string): Promise<Draft> => {
  const lintWrite = plannedAt(tree, posix.join(dir, 'eslint.config.ts'));
  const found = await lintConfigsReader(root, dir);
  const catalogs = dir === '.' ? catalogDraftsOf(tree, world) : [];
  const draft: Draft = {
    dir,
    ranges: [...manifestDraftsOf(tree, world, dir), ...catalogs],
    lintConfig: lintWrite === undefined ? [] : lintConfigRun(lintWrite, found),
  };

  return draft;
};

// Every project's in config order, then the root's.
export const draftsOf = async (tree: Tree, world: World, root: string): Promise<Draft[]> => {
  const drafts = dirsOf(tree)
    .map(async (dir) => {
      return await draftOf(tree, world, root, dir);
    });

  return await Promise.all(drafts);
};

export const isSettled = ({ ranges, lintConfig }: Draft): boolean => {
  return ranges.length === 0 && lintConfig.length === 0;
};
