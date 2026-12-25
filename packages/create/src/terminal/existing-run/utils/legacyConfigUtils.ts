import { join } from 'node:path';

import { CONFIG_PATH, LEGACY_CONFIG_PATH } from '@answers/constants';
import { entryExists } from '@disk';

export const legacyConfigNoticesOf = async (root: string): Promise<string[]> => {
  const hasLegacy = await entryExists(join(root, LEGACY_CONFIG_PATH));
  const notice = `${LEGACY_CONFIG_PATH} is from 1.x and no longer read: ${CONFIG_PATH} holds your answers now, so you `
    + 'can delete the old file.';
  const notices = hasLegacy ? [notice] : [];

  return notices;
};
