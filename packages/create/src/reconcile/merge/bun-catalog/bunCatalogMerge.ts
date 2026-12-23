import { isEqual } from 'es-toolkit';

import { type RangeMove } from '../../types';

// A string, with the colon after it where it is a key, or a bracket.
const TOKEN = /(?<text>"(?:\\.|[^"\\])*")(?<colon>\s*:)?|[[\]{}]/gu;

// The keys down to the default catalog, from the manifest itself.
const CATALOG_PATH = [
  '',
  'workspaces',
  'catalog',
];

// Token by token: a JSON round-trip would reformat every line the user wrote.
export const bunCatalogMerge = (text: string, moves: readonly RangeMove[]): string => {
  const parents: string[] = [];
  let key = '';

  return text
    .replace(TOKEN, (token: string, quoted?: string, colon?: string) => {
      if (quoted === undefined) {
        if (token === '{' || token === '[') {
          parents.push(key);
        }
        else {
          parents.pop();
        }

        return token;
      }

      if (colon !== undefined) {
        key = quoted.slice(1, -1);

        return token;
      }

      const move = moves
        .find(({ name }) => {
          return name === key;
        });

      return move !== undefined && isEqual(parents, CATALOG_PATH) ? `"${move.to}"` : token;
    });
};
