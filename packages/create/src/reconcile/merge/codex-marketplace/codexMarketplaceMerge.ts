import { pick } from 'es-toolkit';

import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';

import {
  filledWith,
  jsonObjectOf,
  listAt,
  mergedTextOf,
} from '../../utils/jsonUtils';

const named = (plugins: readonly ShareValue[], plugin: Share): Share | undefined => {
  return plugins
    .filter(isShare)
    .find(({ name }) => {
      return name === plugin['name'];
    });
};

// The project lists its own plugins here too. An entry of ours keeps what the project set, such as its policy; only
// where it is read from is ours.
export const codexMarketplaceMerge = (world: string, tree: string, path: string): string => {
  const theirs = jsonObjectOf(world, path);
  const ours = jsonObjectOf(tree, path);
  const theirPlugins = listAt(theirs, 'plugins', path);
  const ourPlugins = listAt(ours, 'plugins', path)
    .filter(isShare);
  const current = theirPlugins
    .map((plugin) => {
      const our = isShare(plugin) ? named(ourPlugins, plugin) : undefined;

      if (!isShare(plugin) || our === undefined) {
        return plugin;
      }

      const updated: Share = {
        ...filledWith(plugin, our),
        ...pick(our, ['source']),
      };

      return updated;
    });
  const added = ourPlugins
    .filter((plugin) => {
      return named(theirPlugins, plugin) === undefined;
    });
  const merged: Share = {
    ...filledWith(theirs, ours),
    plugins: [...current, ...added],
  };

  return mergedTextOf(world, theirs, merged);
};
