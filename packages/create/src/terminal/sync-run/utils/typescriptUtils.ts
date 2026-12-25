import { join, posix } from 'node:path';

import {
  mapValues,
  omit,
  pick,
  uniq,
} from 'es-toolkit';

import { type Share, stringRecordOf } from '@assemble/utils/shareUtils';
import { entryExists } from '@disk';
import { compiledReader } from '@reconcile/read/compiled/compiledReader';
import { MANIFEST } from '@reconcile/run/standard/constants';
import { movedConfigsOf } from '@reconcile/run/tsconfig/tsconfigRun';
import { typescriptPinIn } from '@reconcile/run/typescript-pins/typescriptPinsRun';
import { listedTypescriptIn } from '@reconcile/run/utils/moveUtils';
import {
  type Compiled,
  type World,
  type WrittenChange,
} from '@reconcile/types';
import {
  type CatalogEntry,
  catalogsIn,
  heldRangeOf,
} from '@reconcile/utils/catalogUtils';

import { type Tree } from '../../../verify/constants';
import { TYPESCRIPT } from '../../constants';
import {
  manifestIn,
  packagesIn,
  plannedWorldOf,
  type Strings,
} from '../../utils/manifestUtils';
import { prefixOf } from '../../utils/prefixUtils';
import { requiredMovesOf } from '../../utils/requiredVersionUtils';
import { trackedPaths } from '../../utils/trackedUtils';
import { unjudgedNoticesOf } from '../../utils/unjudgedNoticeUtils';
import { SYNC_UPGRADING } from '../constants';

export interface TypescriptMove {
  // Why TypeScript 6 cannot go in, by project.
  readonly stops: readonly string[];
  readonly changes: readonly WrittenChange[];
  readonly notices: readonly string[];
}

// One project's package.json, each `catalog:` read as the range it stands for.
const manifestAt = (world: World, path: string, catalogs: readonly CatalogEntry[]): Share => {
  const manifest = manifestIn(world, path);

  const rangesAt = (field: string): Strings => {
    const ranges = stringRecordOf(manifest, field);

    return mapValues(ranges, (range, name) => {
      return heldRangeOf(catalogs, name, range) ?? range;
    });
  };

  const listed: Share = {
    dependencies: rangesAt('dependencies'),
    devDependencies: rangesAt('devDependencies'),
  };
  const typescript = listedTypescriptIn(listed);
  const read: Share = {
    ...omit(manifest, ['devDependencies']),
    dependencies: {
      ...packagesIn(listed),
      ...(typescript === undefined ? {} : { typescript }),
    },
  };

  return read;
};

const stopOf = (held: Strings, ours: Strings): string | null => {
  const moved: Strings = {
    ...held,
    ...ours,
  };
  const { stop } = requiredMovesOf(moved, ours, (taken) => {
    const packages: Strings = {
      ...held,
      ...pick(ours, taken),
    };

    return packages;
  }, false, SYNC_UPGRADING);

  return stop;
};

const trackedIn = (tracked: readonly string[], dir: string): string[] => {
  return tracked
    .map((path) => {
      return posix.relative(dir, path);
    })
    .filter((path) => {
      return !path.startsWith('../');
    });
};

// What each project below TypeScript 6 asks for to move to it: its configs, or a framework only the user can move.
export const typescriptMoveOf = async (tree: Tree, world: World, root: string): Promise<TypescriptMove> => {
  const offered = plannedWorldOf(tree);
  const plannedCatalogs = catalogsIn(offered);
  const catalogs = catalogsIn(world);
  const shared = packagesIn(manifestAt(world, MANIFEST, catalogs));
  const hasTypesInstalled = await entryExists(join(root, 'node_modules/@types'));
  const isTypedAtRoot = hasTypesInstalled || Object.keys(shared)
    .some((name) => {
      return name.startsWith('@types/');
    });
  const tracked = await trackedPaths(root);
  const dirs = tree.projects
    .map(({ dir }) => {
      return dir;
    });
  const stops: string[] = [];
  const changes: WrittenChange[] = [];
  const notices: string[] = [];
  const unread: string[] = [];

  const pin = typescriptPinIn(world);

  for (const dir of uniq([...dirs, '.'])) {
    const path = posix.join(dir, MANIFEST);
    const manifest = manifestAt(world, path, catalogs);
    const dependencies: Strings = {
      ...pick(shared, [TYPESCRIPT]),
      ...packagesIn(manifest),
      ...(pin === undefined ? {} : { typescript: pin }),
    };
    const held: Share = {
      ...manifest,
      dependencies,
    };
    const local: World = new Map([[MANIFEST, JSON.stringify(held)]]);
    const own = trackedIn(tracked, dir);
    const { compiled, unjudged } = await compiledReader(join(root, dir), local, own, root);

    for (const config of unjudged) {
      unread.push(posix.join(dir, config));
    }

    if (compiled === null) {
      continue;
    }

    const prefix = prefixOf(dir);
    const planned = manifestAt(offered, path, plannedCatalogs);
    const stop = stopOf(dependencies, packagesIn(planned));

    if (stop !== null) {
      stops.push(`${prefix}${stop}`);
    }

    const typed: Compiled = {
      ...compiled,
      hasTypes: compiled.hasTypes || isTypedAtRoot,
    };
    const moved = movedConfigsOf(typed, local, own);

    for (const change of moved.changes) {
      changes.push({
        ...change,
        path: posix.join(dir, change.path),
      });
    }

    for (const notice of moved.notices) {
      notices.push(`${prefix}${notice}`);
    }
  }

  const move: TypescriptMove = {
    stops,
    changes,
    notices: [...notices, ...unjudgedNoticesOf(unread)],
  };

  return move;
};
