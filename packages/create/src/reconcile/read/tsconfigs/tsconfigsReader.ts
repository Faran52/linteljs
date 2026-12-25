import { join } from 'node:path';

import { isString } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { contentIfPresent, entryExists } from '@disk';

import { type Tree } from '../../../verify/constants';
import {
  BUILD_TSCONFIG,
  TOOLING_TSCONFIG,
  TSCONFIG,
} from '../../run/tsconfig/constants';
import { aliasFoldersOf } from '../../run/tsconfig/utils/aliasUtils';
import { isSolution } from '../../run/tsconfig/utils/inputUtils';
import { type Tsconfigs } from '../../types';
import {
  basesOf,
  referencedOf,
  tsconfigOf,
} from '../../utils/tsconfigUtils';

import { listedIn } from './utils/listingUtils';

// The project's tsconfig.json, every config of its own that one extends or references, and the alias folders of ours it
// has.
export const tsconfigsReader = async (root: string, tree: Tree): Promise<Tsconfigs> => {
  const texts = new Map<string, string>();
  const paths = new Set([TSCONFIG, TOOLING_TSCONFIG]);
  let isWhole = true;

  // A Set visits what is added to it on the way.
  for (const path of paths) {
    const text = await contentIfPresent(join(root, path));

    // Decoding one that is not UTF-8 loses bytes, so the run asks before it replaces it.
    if (!isString(text)) {
      isWhole &&= path === TOOLING_TSCONFIG;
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

  const mainText = textOf(texts.get(TSCONFIG));
  const main = tsconfigOf(mainText);
  const isListing = main !== null && !isSolution(main);
  const files = isListing ? await listedIn(root) : [];
  const present = new Set<string>();

  const folders = aliasFoldersOf(tree);

  for (const folder of folders) {
    const isPresent = await entryExists(join(root, folder));

    if (isPresent) {
      present.add(folder);
    }
  }

  const build = await contentIfPresent(join(root, BUILD_TSCONFIG));
  const found: Tsconfigs = {
    texts,
    folders: present,
    listed: isWhole ? files : null,
    build: build === null ? null : textOf(build),
  };

  return found;
};
