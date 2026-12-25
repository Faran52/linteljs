import { partition } from 'es-toolkit';

import { TYPESCRIPT_REFUSED } from '@reconcile/run/standard/constants';
import {
  breakingOf,
  isBehind,
  isOpenTypescript,
  isUnjudgedTypescript,
  stepOf,
} from '@reconcile/run/utils/moveUtils';
import { type Change, type World } from '@reconcile/types';

import { type Tree } from '../../verify/constants';
import {
  FLOOR_NEEDS,
  FRAMEWORKS,
  GATE_NEEDS,
  HOOK_NEEDS,
  type PackageNeed,
  PEER_NEEDS,
  STOPPED,
  TYPESCRIPT,
} from '../constants';

import {
  manifestAfter,
  offeredBy,
  packagesIn,
  type Strings,
} from './manifestUtils';

export interface AskedMove {
  readonly name: string;
  readonly from: string;
  readonly to: string;
}

// The changes with these packages moved and no other.
export type ChangesTaking = (taken: readonly string[]) => Change[];

export interface RequiredMoves {
  // None where the run stops.
  readonly taken: readonly string[];
  // Each move the run takes, with why.
  readonly lines: readonly string[];
  // What a run that takes them would do to the app's framework, which only a yes may, null where it does nothing.
  readonly stop: string | null;
}

export interface RequiredRun extends RequiredMoves {
  readonly changes: readonly Change[];
}

interface TakenMove {
  readonly name: string;
  readonly line: string;
}

interface PeerNeed {
  readonly by: string;
  readonly said: string;
}

const packagesAfter = (world: World, changes: readonly Change[]): Strings => {
  const manifest = manifestAfter(world, changes);

  return packagesIn(manifest);
};

const movesBetween = (before: Strings, after: Strings): AskedMove[] => {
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

// Where a run that keeps the user's versions and one that moves them part.
export const askedMovesOf = (world: World, kept: readonly Change[], moved: readonly Change[]): AskedMove[] => {
  const before = packagesAfter(world, kept);
  const after = packagesAfter(world, moved);

  return movesBetween(before, after);
};

const UNJUDGED = 'linteljs needs 6.0, and this range does not say which version it installs';

const TOO_OPEN = 'linteljs needs 6.0, and this range lets in a later major, which typescript-eslint refuses';

// A range that starts past 6 misses the ceiling of the lint config, which says so itself.
const openNeedsOf = ({ name, from }: AskedMove): string[] => {
  const isUnjudged = isUnjudgedTypescript(name, from);
  const isWide = !isUnjudged && isOpenTypescript(name, from) && isBehind(from, TYPESCRIPT_REFUSED);
  const needs = [
    ...(isUnjudged ? [UNJUDGED] : []),
    ...(isWide ? [TOO_OPEN] : []),
  ];

  return needs;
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
  const wanted = isCeiling ? `a version below ${version}` : `${version} or later`;

  return `${by} needs ${wanted}`;
};

const missedOf = (needs: readonly PackageNeed[], move: AskedMove): string[] => {
  return needs
    .filter((need) => {
      return isMissed(need, move);
    })
    .map(needOf);
};

// What a package of ours asks for, at the version the run leaves it at.
const peerNeedsOf = (move: AskedMove, packages: Strings, ours: Strings): PeerNeed[] => {
  return PEER_NEEDS
    .filter((need) => {
      return isMissed(need, move);
    })
    .flatMap((need) => {
      const { [need.by]: held } = packages;
      const { [need.by]: range } = ours;

      if (held === undefined || range === undefined || stepOf(held, range) === 'major') {
        return [];
      }

      const by = `${need.by} ${breakingOf(range)}`;
      const found: PeerNeed = {
        by: need.by,
        said: needOf({
          ...need,
          by,
        }),
      };

      return found;
    });
};

export const needsOf = (move: AskedMove, packages: Strings, ours: Strings): string[] => {
  const open = openNeedsOf(move);

  if (open.length > 0) {
    return open;
  }

  const floor = missedOf(FLOOR_NEEDS, move);
  const gate = missedOf(GATE_NEEDS, move)
    .map((need) => {
      return `${need}, and check fails without it`;
    });
  const hooks = missedOf(HOOK_NEEDS, move)
    .map((need) => {
      return `${need}, and installs no commit hook below it`;
    });
  const peers = peerNeedsOf(move, packages, ours)
    .map(({ said }) => {
      return said;
    });
  const needs = [
    ...floor,
    ...gate,
    ...hooks,
    ...(peers.length === 0 ? [] : [`${peers.join(' and ')}, and npm refuses to install them together`]),
  ];

  return needs;
};

export const lineOf = (title: string, notes: readonly string[]): string => {
  const noted = notes.length === 0 ? '' : ` (${notes.join('; ')})`;

  return `\n    ${title}${noted}`;
};

export const isRefusedTypescript = (range: string): boolean => {
  const held: AskedMove = {
    name: TYPESCRIPT,
    from: range,
    to: range,
  };

  return isOpenTypescript(TYPESCRIPT, range) || missedOf([...FLOOR_NEEDS, ...GATE_NEEDS], held).length > 0;
};

const namesOf = (moves: readonly TakenMove[]): string[] => {
  return moves
    .map(({ name }) => {
      return name;
    });
};

const linesOf = (moves: readonly TakenMove[]): string[] => {
  return moves
    .map(({ line }) => {
      return line;
    });
};

// Moves what ours cannot install or run without, and on a no only TypeScript and what that one asks for in turn. One
// move may bring the need for another, and one that ends at the app's framework stops the run.
export const requiredMovesOf = (
  moved: Strings,
  ours: Strings,
  packagesTaking: (taken: readonly string[]) => Strings,
  isYes: boolean,
  // The way on for a run that stops.
  upgrading: string,
): RequiredMoves => {
  const requiredAfter = (moves: readonly TakenMove[]): TakenMove[] => {
    const taken = namesOf(moves);
    const packages = packagesTaking(taken);

    return movesBetween(packages, moved)
      .filter((move) => {
        const { name } = move;
        const isBrought = peerNeedsOf(move, packages, ours)
          .some(({ by }) => {
            return taken.includes(by);
          });
        const isAsked = isYes || name === TYPESCRIPT || isBrought;

        return isAsked && !taken.includes(name) && needsOf(move, packages, ours).length > 0;
      })
      .map((move) => {
        const {
          name,
          from,
          to,
        } = move;
        const needs = needsOf(move, packages, ours);
        const found: TakenMove = {
          name,
          line: lineOf(`${name}: ${from} -> ${to}`, needs),
        };

        return found;
      });
  };

  // A round takes a package or has settled, so one for each package is enough, and no answer can keep it going.
  const none: TakenMove[] = [];
  const all = Object.keys(moved)
    .reduce((moves) => {
      const required = requiredAfter(moves);
      const taken = [...moves, ...required];

      return taken;
    }, none);
  const [stops, others] = partition(all, ({ name }) => {
    return FRAMEWORKS.includes(name);
  });
  const isStopped = stops.length > 0;
  const required: RequiredMoves = {
    taken: isStopped ? [] : namesOf(all),
    lines: linesOf(others),
    stop: isStopped ? `${STOPPED}${linesOf(stops).join('')}\n  ${upgrading}` : null,
  };

  return required;
};

export const requiredRunOf = (
  world: World,
  tree: Tree,
  moved: readonly Change[],
  changesTaking: ChangesTaking,
  isYes: boolean,
  upgrading: string,
): RequiredRun => {
  const after = packagesAfter(world, moved);
  const ours = offeredBy(tree);
  const required = requiredMovesOf(after, ours, (taken) => {
    const changes = changesTaking(taken);

    return packagesAfter(world, changes);
  }, isYes, upgrading);
  const run: RequiredRun = {
    ...required,
    changes: changesTaking(required.taken),
  };

  return run;
};

export const requiredNoticesOf = (lines: readonly string[]): string[] => {
  const title = 'package.json takes the version linteljs sets up for these packages, which it cannot do without:';
  const notice = `${title}${lines.join('')}`;
  const notices = lines.length === 0 ? [] : [notice];

  return notices;
};
