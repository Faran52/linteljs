import { keysOf } from '@utils/objectUtils';

import { PLUGIN_DIR, PLUGIN_FILES } from '../../../write/constants';

// A path outside the plugin ships whatever the agents.
export const isShippedFor = (path: string, agents: readonly string[]): boolean => {
  if (!path.startsWith(`${PLUGIN_DIR}/`)) {
    return true;
  }

  return keysOf(PLUGIN_FILES)
    .some((agent) => {
      return agents.includes(agent) && PLUGIN_FILES[agent].includes(path);
    });
};
