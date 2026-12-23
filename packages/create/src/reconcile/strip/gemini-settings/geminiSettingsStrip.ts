import { CONTEXT } from '@assemble/write/gemini-settings/constants';

import { hooksStrip } from '../../utils/hookUtils';
import { jsonObjectOf, strippedTextOf } from '../../utils/jsonUtils';

// The context files carry no name of ours, so they stay beside anything of the project's.
export const geminiSettingsStrip = (world: string, path: string): string | null => {
  const current = jsonObjectOf(world, path);
  const stripped = hooksStrip(current, path);

  return strippedTextOf(world, current, stripped, { context: CONTEXT });
};
