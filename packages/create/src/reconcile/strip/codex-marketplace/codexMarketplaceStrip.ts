import { isShare, type Share } from '@assemble/utils/shareUtils';
import { MARKETPLACE } from '@assemble/write/codex-marketplace/constants';

import {
  jsonObjectOf,
  listAt,
  strippedTextOf,
} from '../../utils/jsonUtils';

// Codex needs the marketplace's name and its list, so both stay while the project lists a plugin of its own.
export const codexMarketplaceStrip = (world: string, path: string): string | null => {
  const current = jsonObjectOf(world, path);
  const listed = listAt(current, 'plugins', path);
  const plugins = listed
    .filter((plugin) => {
      return !isShare(plugin) || plugin['name'] !== 'linteljs';
    });

  if (plugins.length === listed.length) {
    return world;
  }

  const stripped: Share = {
    ...current,
    plugins,
  };
  const shape: Share = {
    ...MARKETPLACE,
    plugins: [],
  };

  return strippedTextOf(world, current, stripped, shape);
};
