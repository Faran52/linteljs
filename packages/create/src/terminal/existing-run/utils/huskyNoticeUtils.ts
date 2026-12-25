import { join } from 'node:path';

import { textOf } from '@utils/contentUtils';

import { readIfPresent } from '@disk';
import { HUSKY_FLOOR } from '@reconcile/run/standard/constants';
import { isBehind } from '@reconcile/run/utils/moveUtils';
import { type Change, type World } from '@reconcile/types';

import { manifestAfter, packagesIn } from '../../utils/manifestUtils';
import { HUSKY_HOOK, HUSKY_SOURCING } from '../constants';

// The hooks this run leaves as they are, with the lines Husky 8 put in each.
export const huskyNoticesOf = async (
  root: string,
  world: World,
  changes: readonly Change[],
  tracked: readonly string[],
): Promise<string[]> => {
  const { husky } = packagesIn(manifestAfter(world, changes));

  if (husky === undefined || isBehind(husky, HUSKY_FLOOR)) {
    return [];
  }

  const replaced = changes
    .map(({ path }) => {
      return path;
    });
  const hooks = tracked
    .filter((path) => {
      return HUSKY_HOOK.test(path) && !replaced.includes(path);
    });
  const sourcing: string[] = [];

  for (const path of hooks) {
    const found = await readIfPresent(join(root, path));
    const text = textOf(found);

    if (HUSKY_SOURCING.test(text)) {
      sourcing.push(path);
    }
  }

  const paths = sourcing.join(', ');
  const notice = `Husky 9 warns about the line that loads husky.sh, and Husky 10 fails on it: take it out of ${paths}.`;
  const notices = paths === '' ? [] : [notice];

  return notices;
};
