import { posix } from 'node:path';

import { isNil, uniq } from 'es-toolkit';

import { lintConfigsReader } from '@reconcile/read/lint-configs/lintConfigsReader';
import { dependenciesRun, type DependencyMoves } from '@reconcile/run/dependencies/dependenciesRun';
import { lintConfigRun } from '@reconcile/run/lint-config/lintConfigRun';
import { type World, type WrittenChange } from '@reconcile/types';

import { type Tree } from '../../../verify/constants';

// What a sync offers in one directory: the root's or a project's.
export interface Draft extends DependencyMoves {
  readonly dir: string;
  // The package.json the moves are for, as it is on disk.
  readonly manifest: string;
  readonly lintConfig: readonly WrittenChange[];
}

const NO_MOVES: DependencyMoves = {
  upgrades: [],
  peers: [],
};

const draftOf = async (tree: Tree, world: World, root: string, dir: string): Promise<Draft> => {
  const plannedAt = (name: string) => {
    return tree.writes
      .find(({ path }) => {
        return path === posix.join(dir, name);
      });
  };

  const manifestWrite = plannedAt('package.json');
  const manifest = manifestWrite === undefined ? null : world.get(manifestWrite.path);
  const moves = manifestWrite === undefined || isNil(manifest)
    ? NO_MOVES
    : dependenciesRun(manifestWrite.content, manifest, manifestWrite.path);
  const lintWrite = plannedAt('eslint.config.ts');
  const found = await lintConfigsReader(root, dir);
  const draft: Draft = {
    dir,
    manifest: manifest ?? '',
    ...moves,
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

export const isSettled = ({
  upgrades,
  peers,
  lintConfig,
}: Draft): boolean => {
  return upgrades.length === 0 && peers.length === 0 && lintConfig.length === 0;
};
