import { type Share } from '@assemble/utils/shareUtils';

import { type RangeMove } from '../../types';
import {
  indentedAs,
  jsonObjectOf,
  objectAt,
} from '../../utils/jsonUtils';

const FIELDS = ['dependencies', 'devDependencies'];

// Before the first name that sorts after it, so a sorted list stays sorted and an unsorted one keeps its order.
const withAdded = (field: Share, name: string, range: string): Share => {
  const entries = Object.entries(field);
  const after = entries
    .findIndex(([key]) => {
      return key.localeCompare(name, 'en') > 0;
    });
  const at = after === -1 ? entries.length : after;
  const added = entries.toSpliced(at, 0, [name, range]);

  return Object.fromEntries(added);
};

// Only the named ranges move, each in every field that holds it, and the file keeps its indent.
export const rangesMerge = (text: string, moves: readonly RangeMove[], path: string): string => {
  const merged = jsonObjectOf(text, path);

  for (const {
    name,
    from,
    to,
  } of moves) {
    if (from === undefined) {
      const development = objectAt(merged, 'devDependencies', path);

      merged['devDependencies'] = withAdded(development, name, to);
    }

    for (const field of FIELDS) {
      const held = objectAt(merged, field, path);

      if (from !== undefined && held[name] === from) {
        merged[field] = {
          ...held,
          [name]: to,
        };
      }
    }
  }

  return indentedAs(text, merged);
};
