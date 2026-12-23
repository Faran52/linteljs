import { hooksStrip } from '../../utils/hookUtils';
import {
  filledWith,
  jsonObjectOf,
  mergedTextOf,
  objectAt,
} from '../../utils/jsonUtils';

// The project's own answers win, a plugin it turned off included; only where our marketplaces are read from is ours.
// The plugin carries its hooks, so one of ours in the settings is an older run's.
export const claudeSettingsMerge = (world: string, tree: string, path: string): string => {
  const current = jsonObjectOf(world, path);
  const theirs = hooksStrip(current, path);
  const ours = jsonObjectOf(tree, path);
  const theirPlugins = objectAt(theirs, 'enabledPlugins', path);
  const ourPlugins = objectAt(ours, 'enabledPlugins', path);
  const merged = {
    ...filledWith(theirs, ours),
    enabledPlugins: filledWith(theirPlugins, ourPlugins),
    extraKnownMarketplaces: {
      ...objectAt(theirs, 'extraKnownMarketplaces', path),
      ...objectAt(ours, 'extraKnownMarketplaces', path),
    },
  };

  return mergedTextOf(world, current, merged);
};
