import { isString } from 'es-toolkit';

import { parsedAs } from '@utils/objectUtils';

import { isShare, type Share } from '@assemble/utils/shareUtils';

import {
  indentedAs,
  jsonObjectOf,
  listAt,
} from '../../utils/jsonUtils';

const stringsAt = (config: Share, key: string, path: string): string[] => {
  return listAt(config, key, path).filter(isString);
};

// VS Code reads an id in any casing.
const idsOf = (config: Share, key: string, path: string): string[] => {
  return stringsAt(config, key, path)
    .map((id) => {
      return id.toLowerCase();
    });
};

// Adds what the file neither recommends nor lists as unwanted. One with comments, which a rewrite would lose, stays as
// it is.
export const vscodeExtensionsMerge = (world: string, tree: string, path: string): string => {
  const theirs = parsedAs(world, isShare);

  if (theirs === null) {
    return world;
  }

  const ours = jsonObjectOf(tree, path);
  const recommended = listAt(theirs, 'recommendations', path);
  const known = [...idsOf(theirs, 'recommendations', path), ...idsOf(theirs, 'unwantedRecommendations', path)];
  const missing = stringsAt(ours, 'recommendations', path)
    .filter((id) => {
      const plain = id.toLowerCase();

      return !known.includes(plain);
    });
  const merged: Share = {
    ...theirs,
    recommendations: [...recommended, ...missing],
  };

  return missing.length === 0 ? world : indentedAs(world, merged);
};
