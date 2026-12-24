import { join } from 'node:path';

import { isNil } from 'es-toolkit';

import { contentIfPresent } from '@disk';

import { isBirthOnly } from '../../run/changes/changesRun';
import { type World } from '../../types';

const CONFIG = /^(?<tool>[a-z-]+\.config)\.[cm]?[jt]s$/u;

const EXTENSIONS = [
  'js',
  'mjs',
  'ts',
  'cjs',
  'mts',
  'cts',
];

// The World, with a build or test config the project spells another way at our path, where ours would be a second one.
export const buildConfigsReader = async (root: string, world: World): Promise<World> => {
  const found = new Map(world);

  for (const [path, content] of world) {
    const tool = CONFIG.exec(path)?.groups?.['tool'];

    if (tool === undefined || !isNil(content) || !isBirthOnly(path)) {
      continue;
    }

    for (const extension of EXTENSIONS) {
      const own = await contentIfPresent(join(root, `${tool}.${extension}`));

      if (own !== null) {
        found.set(path, own);
        break;
      }
    }
  }

  return found;
};
