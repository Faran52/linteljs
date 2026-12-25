import { type Share, stringRecordOf } from '@assemble/utils/shareUtils';
import { needsRun } from '@reconcile/run/needs/needsRun';
import { RELEASED_WITH } from '@reconcile/run/standard/constants';
import { stepOf } from '@reconcile/run/utils/moveUtils';
import {
  type Change,
  type World,
  type WrittenChange,
} from '@reconcile/types';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import {
  manifestAfter,
  offeredBy,
  packagesIn,
} from '../../utils/manifestUtils';
import {
  type AskedMove,
  lineOf,
  needsOf,
  type RequiredRun,
} from '../../utils/requiredVersionUtils';
import {
  EITHER_WAY,
  KEEPING,
  STOPPING,
} from '../constants';

// A run that keeps the user's versions.
export interface KeptRun {
  readonly world: World;
  readonly kept: readonly Change[];
  readonly tree: Tree;
}

const TAKING = 'To take them, set those versions in package.json and install, or run create --existing without '
  + '--yes in a terminal and answer Yes.';

// One question for every package, so a user weighs them together.
export const moveQuestionOf = (moves: readonly AskedMove[], {
  world,
  kept,
  tree,
}: KeptRun, { lines: required, stop }: Pick<RequiredRun, 'lines' | 'stop'>): string => {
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
  const refusing = stop === null ? KEEPING : STOPPING;
  const isTaken = stop === null && required.length > 0;
  const taken = isTaken ? `\n  ${EITHER_WAY}${required.join('')}` : '';

  return `Move these packages to the major version linteljs sets up? ${refusing}${lines.join('')}${taken}\n`;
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
  const noun = scripts.length === 1 ? 'script' : 'scripts';
  const run = scripts.length === 0 ? [] : [`the ${noun} ${scripts.join(', ')}`];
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
  const before = packagesIn(manifestAfter(world, []));
  const ours = offeredBy(tree);
  const lines = moves
    .map((move) => {
      const {
        name,
        from,
        to,
      } = move;
      const release = RELEASED_WITH.get(name);
      const isAdded = release !== undefined && before[name] === undefined;
      const added = isAdded ? [`added to match your ${release.lead}`] : [];
      const readers = readersOf(name, manifest, kept);
      const used = readers.length === 0 ? [] : [`used by ${readers.join(', ')}`];
      const needs = needsOf(move, packages, ours);

      return lineOf(`${name}: ${from}, where linteljs sets up ${to}`, [
        ...added,
        ...used,
        ...needs,
      ]);
    });
  const notice = `package.json keeps your version of these packages:${lines.join('')}\n  ${TAKING}`;

  const notices = [notice];

  return notices;
};
