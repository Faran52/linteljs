import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
  type Share,
  stringRecordOf,
} from '@assemble/utils/shareUtils';
import { needsRun } from '@reconcile/run/needs/needsRun';
import { isBehind, stepOf } from '@reconcile/run/utils/moveUtils';
import {
  type Change,
  type World,
  type WrittenChange,
} from '@reconcile/types';
import { jsonObjectOf } from '@reconcile/utils/jsonUtils';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import {
  GATE_NEEDS,
  type PackageNeed,
  PEER_NEEDS,
} from '../constants';

import {
  MANIFEST,
  packagesIn,
  type Strings,
} from './manifestNoticeUtils';

export interface AskedMove {
  readonly name: string;
  readonly from: string;
  readonly to: string;
}

// A run that keeps the user's versions.
export interface KeptRun {
  readonly world: World;
  readonly kept: readonly Change[];
  readonly tree: Tree;
}

const TAKING = 'To take them, set those versions in package.json and install, or run create --existing alone in a '
  + 'terminal and answer Yes.';

export const manifestAfter = (world: World, changes: readonly Change[]): Share => {
  const written = changes
    .find((change): change is WrittenChange => {
      return change.kind !== 'remove' && change.path === MANIFEST;
    });
  const text = textOf(written?.content ?? world.get(MANIFEST));

  return parsedAs(text, isShare) ?? {};
};

const offeredBy = ({ writes }: Tree): Strings => {
  const manifest = writes
    .find(({ path }) => {
      return path === MANIFEST;
    });
  const text = textOf(manifest?.content);
  const parsed = jsonObjectOf(text, MANIFEST);

  return packagesIn(parsed);
};

// Where a run that keeps the user's versions and one that moves them part.
export const askedMovesOf = (world: World, kept: readonly Change[], moved: readonly Change[]): AskedMove[] => {
  const keptManifest = manifestAfter(world, kept);
  const movedManifest = manifestAfter(world, moved);
  const before = packagesIn(keptManifest);
  const after = packagesIn(movedManifest);

  return Object.entries(before)
    .flatMap(([name, from]) => {
      const { [name]: to } = after;
      const move: AskedMove[] = to === undefined || to === from
        ? []
        : [{
            name,
            from,
            to,
          }];

      return move;
    });
};

const isMissed = ({
  name,
  version,
  isCeiling = false,
}: PackageNeed, move: AskedMove): boolean => {
  return name === move.name && isBehind(move.from, version) !== isCeiling;
};

const needOf = ({
  by,
  version,
  isCeiling = false,
}: PackageNeed): string => {
  const wanted = isCeiling ? `one below ${version}` : `${version} or later`;

  return `${by} needs ${wanted}`;
};

const needsOf = (move: AskedMove, packages: Strings, ours: Strings): string[] => {
  const gate = GATE_NEEDS
    .filter((need) => {
      return isMissed(need, move);
    })
    .map((need) => {
      return `${needOf(need)}, and check fails without it`;
    });
  const peers = PEER_NEEDS
    .filter((need) => {
      const { [need.by]: held } = packages;
      const { [need.by]: range } = ours;
      const isOurs = held !== undefined && range !== undefined && stepOf(held, range) !== 'major';

      return isOurs && isMissed(need, move);
    })
    .map((need) => {
      return `${needOf(need)}, and npm refuses to install them together`;
    });
  const needs = [...gate, ...peers];

  return needs;
};

const lineOf = (title: string, notes: readonly string[]): string => {
  const noted = notes.length === 0 ? '' : ` (${notes.join('; ')})`;

  return `\n    ${title}${noted}`;
};

// One question for every package, so a user weighs them together.
export const moveQuestionOf = (moves: readonly AskedMove[], {
  world,
  kept,
  tree,
}: KeptRun): string => {
  const manifest = manifestAfter(world, kept);
  const packages = packagesIn(manifest);
  const ours = offeredBy(tree);
  const lines = moves
    .map((move) => {
      const {
        name,
        from,
        to,
      } = move;
      const down = stepOf(from, to) === 'down' ? ['a step down'] : [];
      const needs = needsOf(move, packages, ours);

      return lineOf(`${name}: ${from} -> ${to}`, [...down, ...needs]);
    });

  return `Move these packages to the major version linteljs sets up? No keeps yours.${lines.join('')}\n`;
};

// The files this run writes and the scripts that run on a package.
const readersOf = (name: string, manifest: Share, kept: readonly Change[]): string[] => {
  const files = kept
    .filter((change): change is WrittenChange => {
      return change.kind !== 'remove';
    })
    .filter(({ path, content }) => {
      const write: TreeWrite = {
        path,
        content,
        source: 'project',
      };
      const needed = needsRun([write], []);

      return needed.has(name);
    })
    .map(({ path }) => {
      return path;
    });
  const commands = stringRecordOf(manifest, 'scripts');
  const scripts = Object.entries(commands)
    .filter(([, command]) => {
      const needed = needsRun([], [command]);

      return needed.has(name);
    })
    .map(([script]) => {
      return script;
    });
  const run = scripts.length === 0 ? [] : [`the scripts ${scripts.join(', ')}`];
  const readers = [...files, ...run];

  return readers;
};

// What a run that kept the user's versions left, and what of ours is written for the newer ones.
export const keptNoticesOf = (moves: readonly AskedMove[], {
  world,
  kept,
  tree,
}: KeptRun): string[] => {
  if (moves.length === 0) {
    return [];
  }

  const manifest = manifestAfter(world, kept);
  const packages = packagesIn(manifest);
  const ours = offeredBy(tree);
  const lines = moves
    .map((move) => {
      const {
        name,
        from,
        to,
      } = move;
      const readers = readersOf(name, manifest, kept);
      const used = readers.length === 0 ? [] : [`used by ${readers.join(', ')}`];
      const needs = needsOf(move, packages, ours);

      return lineOf(`${name}: ${from}, where linteljs sets up ${to}`, [...used, ...needs]);
    });
  const notice = `package.json keeps your version of these packages:${lines.join('')}\n  ${TAKING}`;

  const notices = [notice];

  return notices;
};
