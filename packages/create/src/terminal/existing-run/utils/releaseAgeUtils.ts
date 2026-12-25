import { join } from 'node:path';

import { textOf } from '@utils/contentUtils';

import { entryExists } from '@disk';
import { type Change, type World } from '@reconcile/types';

import { PNPM_SETTINGS } from '../../constants';
import { RELEASE_AGE_ADDED } from '../constants';

const hasReleaseAge = (text: string): boolean => {
  return /^minimumReleaseAge:/mu.test(text);
};

// pnpm holds a lockfile to the rule as well. Yarn and Bun read theirs only for a version they have yet to pick.
export const releaseAgeNoticesOf = async (
  root: string,
  world: World,
  changes: readonly Change[],
): Promise<string[]> => {
  const before = textOf(world.get(PNPM_SETTINGS));
  const isAdded = !hasReleaseAge(before) && changes
    .some((change) => {
      if (change.kind === 'remove' || change.path !== PNPM_SETTINGS) {
        return false;
      }

      const after = textOf(change.content);

      return hasReleaseAge(after);
    });
  const isLocked = isAdded && await entryExists(join(root, 'pnpm-lock.yaml'));
  const notices = isLocked ? [RELEASE_AGE_ADDED] : [];

  return notices;
};
