import { isEmptyObject, omit } from 'es-toolkit';

import { type Share } from '@assemble/utils/shareUtils';
import { UNNAMED_SETTINGS } from '@assemble/write/claude-settings/constants';

import { hooksStrip, isOurs } from '../../utils/hookUtils';
import {
  jsonObjectOf,
  objectAt,
  strippedTextOf,
} from '../../utils/jsonUtils';

const STATUS_LINES = ['statusLine', 'subagentStatusLine'];

// The key goes too where it held our entry alone.
const entryStrip = (settings: Share, key: string, name: string, path: string): Share => {
  const entries = objectAt(settings, key, path);

  if (!Object.hasOwn(entries, name)) {
    return settings;
  }

  const own = omit(entries, [name]);
  const stripped: Share = isEmptyObject(own)
    ? omit(settings, [key])
    : {
        ...settings,
        [key]: own,
      };

  return stripped;
};

export const claudeSettingsStrip = (world: string, path: string): string | null => {
  const current = jsonObjectOf(world, path);
  const statusLines = STATUS_LINES
    .filter((key) => {
      return isOurs(current[key]);
    });
  const unwired = hooksStrip(omit(current, statusLines), path);
  const unplugged = entryStrip(unwired, 'enabledPlugins', 'linteljs@linteljs', path);
  const stripped = entryStrip(unplugged, 'extraKnownMarketplaces', 'linteljs', path);

  return strippedTextOf(world, current, stripped, UNNAMED_SETTINGS);
};
