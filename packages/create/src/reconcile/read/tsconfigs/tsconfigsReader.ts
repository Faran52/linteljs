import { join } from 'node:path';

import { isString } from 'es-toolkit';

import { contentIfPresent, entryExists } from '@disk';

import { type Tree } from '../../../verify/constants';
import { TOOLING_TSCONFIG, TSCONFIG } from '../../run/tsconfig/constants';
import { aliasFoldersOf } from '../../run/tsconfig/utils/aliasUtils';
import { type Tsconfigs } from '../../types';
import {
  basesOf,
  referencedOf,
  tsconfigOf,
} from '../../utils/tsconfigUtils';

// The project's tsconfig.json, every config of its own that one extends or references, and the alias folders of ours it
// has.
export const tsconfigsReader = async (root: string, tree: Tree): Promise<Tsconfigs> => {
  const texts = new Map<string, string>();
  const paths = new Set([TSCONFIG, TOOLING_TSCONFIG]);

  // A Set visits what is added to it on the way.
  for (const path of paths) {
    const text = await contentIfPresent(join(root, path));

    // Decoding one that is not UTF-8 loses bytes, so the run asks before it replaces it.
    if (!isString(text)) {
      continue;
    }

    texts.set(path, text);

    const config = tsconfigOf(text);

    if (config !== null) {
      const linkedPaths = [...basesOf(path, config), ...referencedOf(path, config)];

      for (const linked of linkedPaths) {
        paths.add(linked);
      }
    }
  }

  const present = new Set<string>();

  const folders = aliasFoldersOf(tree);

  for (const folder of folders) {
    const isPresent = await entryExists(join(root, folder));

    if (isPresent) {
      present.add(folder);
    }
  }

  const found: Tsconfigs = {
    texts,
    folders: present,
  };

  return found;
};
