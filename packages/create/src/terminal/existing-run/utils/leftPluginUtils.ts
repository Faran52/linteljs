import {
  breakingOf,
  isBehind,
  isCapped,
} from '@reconcile/run/utils/moveUtils';
import { type Change, type World } from '@reconcile/types';

import { type Tree } from '../../../verify/constants';
import {
  GATE_NEEDS,
  LEFT_NEEDS,
  type PackageNeed,
  PEER_NEEDS,
} from '../../constants';

import { manifestAfter, offeredBy } from './keptVersionUtils';
import { packagesIn } from './manifestNoticeUtils';

const LEFT = [...LEFT_NEEDS]
  .map(([name, version]) => {
    const need: PackageNeed = {
      by: 'eslint',
      name,
      version,
    };

    return need;
  });

const LINT_NEEDS = [...PEER_NEEDS, ...LEFT];

const isRefused = (range: string, floor: string): boolean => {
  const isReached = !isCapped(range) && breakingOf(range) === breakingOf(floor);

  return isBehind(range, floor) && !isReached;
};

// ESLint or our lint config, at the version that refuses what is behind.
const isGated = (by: string, held: string): boolean => {
  return GATE_NEEDS
    .some(({ name, version }) => {
      return name === by && !isBehind(held, version);
    });
};

// The lint plugins the setup does not list, so it has no version of its own to move them to.
export const leftPluginNoticesOf = (world: World, tree: Tree, changes: readonly Change[]): string[] => {
  const manifest = manifestAfter(world, changes);
  const packages = packagesIn(manifest);
  const ours = offeredBy(tree);
  const lines = LINT_NEEDS
    .flatMap(({
      by,
      name,
      version,
    }) => {
      const { [by]: asking, [name]: held } = packages;

      if (asking === undefined || held === undefined || ours[name] !== undefined) {
        return [];
      }

      const line = `\n    ${name}: ${held} (${by} ${breakingOf(asking)} needs ${version} or later)`;

      const found = isGated(by, asking) && isRefused(held, version) ? [line] : [];

      return found;
    });
  const named = lines.join('');
  const notice = `npm refuses to install these packages, which linteljs does not set up:${named}\n  Set a newer `
    + 'version in package.json, or take the package out if only your old lint config used it.';
  const notices = lines.length === 0 ? [] : [notice];

  return notices;
};
