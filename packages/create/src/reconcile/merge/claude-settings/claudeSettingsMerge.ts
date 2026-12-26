import {
  filledWith,
  jsonObjectOf,
  mergedTextOf,
  objectAt,
} from '../../utils/jsonUtils';

// The project's own answers win, a plugin it turned off included; only where our marketplaces are read from is ours.
export const claudeSettingsMerge = (world: string, tree: string, path: string): string => {
  const theirs = jsonObjectOf(world, path);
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

  return mergedTextOf(world, theirs, merged);
};
