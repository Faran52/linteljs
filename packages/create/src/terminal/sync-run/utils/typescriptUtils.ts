import { join, posix } from 'node:path';

import { omit, uniq } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import { isShare, type Share } from '@assemble/utils/shareUtils';
import { entryExists } from '@disk';
import { compiledReader } from '@reconcile/read/compiled/compiledReader';
import { MANIFEST } from '@reconcile/run/standard/constants';
import { movedConfigsOf } from '@reconcile/run/tsconfig/tsconfigRun';
import { typescriptPinIn } from '@reconcile/run/typescript-pins/typescriptPinsRun';
import { isDefaultCatalog, type Ranges } from '@reconcile/run/utils/moveUtils';
import {
  type Change,
  type Compiled,
  type World,
  type WrittenChange,
} from '@reconcile/types';
import { catalogRangesIn } from '@reconcile/utils/workspaceCatalogUtils';

import { type Tree } from '../../../verify/constants';
import { TYPESCRIPT } from '../../constants';
import { uncataloguedOf } from '../../utils/heldCatalogUtils';
import { packagesIn, type Strings } from '../../utils/manifestUtils';
import { prefixOf } from '../../utils/prefixUtils';
import { isFloorMissed, requiredRunOf } from '../../utils/requiredVersionUtils';
import { trackedPaths } from '../../utils/trackedUtils';
import { SYNC_UPGRADING } from '../constants';

export interface TypescriptMove {
  // Why TypeScript 6 cannot go in, by project.
  readonly stops: readonly string[];
  readonly changes: readonly WrittenChange[];
  readonly notices: readonly string[];
}

const plannedWorldOf = ({ writes }: Tree): World => {
  const entries = writes
    .map(({ path, content }) => {
      const entry: [string, typeof content] = [path, content];

      return entry;
    });

  return new Map(entries);
};

// A single repo is planned with no catalog, so one of its own that holds TypeScript 5 gives way to a range.
export const ownRangeOf = (tree: Tree, world: World): World => {
  const planned = catalogRangesIn(plannedWorldOf(tree));
  const held = catalogRangesIn(world)
    .get(TYPESCRIPT);
  const isLeft = planned.has(TYPESCRIPT) || held === undefined || !isFloorMissed(held);

  return isLeft ? world : uncataloguedOf(world, held);
};

// One project's package.json, each `catalog:` read as the range it stands for.
const manifestAt = (world: World, dir: string, catalog: Ranges): Share => {
  const path = posix.join(dir, MANIFEST);
  const text = textOf(world.get(path));
  const manifest = parsedAs(text, isShare) ?? {};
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

const manifestChange = (manifest: Share): WrittenChange => {
  const change: WrittenChange = {
    kind: 'update',
    path: MANIFEST,
    content: JSON.stringify(manifest),
    needsApproval: false,
  };

  return change;
};

const stopOf = (held: Share, planned: Share): string | null => {
  const ours = packagesIn(planned);
  const { content } = manifestChange(held);
  const world: World = new Map([[MANIFEST, content]]);
  const tree: Tree = {
    writes: [{
      path: MANIFEST,
      content: JSON.stringify(planned),
      source: 'project',
    }],
    projects: [],
  };

  const changesTaking = (taken: readonly string[]): Change[] => {
    const moved = Object.entries(ours)
      .filter(([name]) => {
        return taken.includes(name);
      });
    const dependencies: Strings = {
      ...packagesIn(held),
      ...Object.fromEntries(moved),
    };
    const change = manifestChange({ dependencies });
    const changes = [change];

    return changes;
  };

  const names = Object.keys(ours);
  const { stop } = requiredRunOf(world, tree, changesTaking(names), changesTaking, false, SYNC_UPGRADING);

  return stop;
};

const trackedIn = (tracked: readonly string[], dir: string): string[] => {
  const folder = dir === '.' ? '' : `${dir}/`;

  return tracked
    .filter((path) => {
      return path.startsWith(folder);
    })
    .map((path) => {
      return path.slice(folder.length);
    });
};

// What each project below TypeScript 6 asks for to move to it: its configs, or a framework only the user can move.
export const typescriptMoveOf = async (tree: Tree, world: World, root: string): Promise<TypescriptMove> => {
  const offered = plannedWorldOf(tree);
  const plannedCatalog = catalogRangesIn(offered);
  const catalog = catalogRangesIn(world);
  const shared = packagesIn(manifestAt(world, '.', catalog));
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
    const manifest = manifestAt(world, dir, catalog);
    const held: Share = {
      ...manifest,
      dependencies: {
        ...(shared[TYPESCRIPT] === undefined ? {} : { typescript: shared[TYPESCRIPT] }),
        ...packagesIn(manifest),
        ...(pin === undefined ? {} : { typescript: pin }),
      },
    };
    const local: World = new Map([[MANIFEST, JSON.stringify(held)]]);
    const own = trackedIn(tracked, dir);
    const compiled = await compiledReader(join(root, dir), local, own);

    if (compiled === null) {
      continue;
    }

    const prefix = prefixOf(dir);
    const stop = stopOf(held, manifestAt(offered, dir, plannedCatalog));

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
