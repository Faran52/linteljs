import { join, posix } from 'node:path';

import {
  omit,
  pick,
  uniq,
} from 'es-toolkit';

import { type Share } from '@assemble/utils/shareUtils';
import { entryExists } from '@disk';
import { compiledReader } from '@reconcile/read/compiled/compiledReader';
import { MANIFEST } from '@reconcile/run/standard/constants';
import { movedConfigsOf } from '@reconcile/run/tsconfig/tsconfigRun';
import { typescriptPinIn } from '@reconcile/run/typescript-pins/typescriptPinsRun';
import { isDefaultCatalog, type Ranges } from '@reconcile/run/utils/moveUtils';
import {
  type Compiled,
  type World,
  type WrittenChange,
} from '@reconcile/types';
import { catalogRangesIn } from '@reconcile/utils/workspaceCatalogUtils';

import { type Tree } from '../../../verify/constants';
import { TYPESCRIPT } from '../../constants';
import { uncataloguedOf } from '../../utils/heldCatalogUtils';
import {
  manifestIn,
  packagesIn,
  plannedWorldOf,
  type Strings,
} from '../../utils/manifestUtils';
import { prefixOf } from '../../utils/prefixUtils';
import { isFloorMissed, requiredMovesOf } from '../../utils/requiredVersionUtils';
import { trackedPaths } from '../../utils/trackedUtils';
import { SYNC_UPGRADING } from '../constants';

export interface TypescriptMove {
  // Why TypeScript 6 cannot go in, by project.
  readonly stops: readonly string[];
  readonly changes: readonly WrittenChange[];
  readonly notices: readonly string[];
}

// A single repo is planned with no catalog, so one of its own that holds TypeScript 5 gives way to a range.
export const ownRangeOf = (tree: Tree, world: World): World => {
  const planned = catalogRangesIn(plannedWorldOf(tree));
  const held = catalogRangesIn(world)
    .get(TYPESCRIPT);
  const isLeft = planned.has(TYPESCRIPT) || held === undefined || !isFloorMissed(held);

  return isLeft ? world : uncataloguedOf(world, held);
};

// One project's package.json, each `catalog:` read as the range it stands for.
const manifestAt = (world: World, path: string, catalog: Ranges): Share => {
  const manifest = manifestIn(world, path);
  const listed = packagesIn(manifest);
  const packages = Object.entries(listed)
    .map(([name, range]) => {
      const shared = isDefaultCatalog(range) ? catalog.get(name) : undefined;
      const entry: [string, string] = [name, shared ?? range];

      return entry;
    });
  const read: Share = {
    ...omit(manifest, ['devDependencies']),
    dependencies: Object.fromEntries(packages),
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
  const plannedCatalog = catalogRangesIn(offered);
  const catalog = catalogRangesIn(world);
  const shared = packagesIn(manifestAt(world, MANIFEST, catalog));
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

  const pin = typescriptPinIn(world);

  for (const dir of uniq([...dirs, '.'])) {
    const path = posix.join(dir, MANIFEST);
    const manifest = manifestAt(world, path, catalog);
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
    const compiled = await compiledReader(join(root, dir), local, own);

    if (compiled === null) {
      continue;
    }

    const prefix = prefixOf(dir);
    const planned = manifestAt(offered, path, plannedCatalog);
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
    notices,
  };

  return move;
};
