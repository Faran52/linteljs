import { pick } from 'es-toolkit';

import { CURSOR_HOOKS } from '@assemble/write/cursor-hooks/constants';

import { hooksStrip } from '../../utils/hookUtils';
import { jsonObjectOf, strippedTextOf } from '../../utils/jsonUtils';

export const cursorHooksStrip = (world: string, path: string): string | null => {
  const current = jsonObjectOf(world, path);
  const stripped = hooksStrip(current, path);
  const shape = pick(CURSOR_HOOKS, ['version']);

  return strippedTextOf(world, current, stripped, shape);
};
