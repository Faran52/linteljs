import { type Share } from '@assemble/utils/shareUtils';

import { type RangeMove } from '../../types';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';

// Before the first name that sorts after it, so a sorted list stays sorted and an unsorted one keeps its order. A name
// already there keeps its place, since `fromEntries` overwrites a repeated key where it first stood.
const withRange = (field: Share, name: string, range: string): Share => {
  const entries = Object.entries(field);
  const after = entries
    .findIndex(([key]) => {
      return key.localeCompare(name, 'en') > 0;
    });
  const at = after === -1 ? entries.length : after;
  const added = entries.toSpliced(at, 0, [name, range]);

  return Object.fromEntries(added);
};

// Only the named ranges move, each in the field the project keeps it in, and the file keeps its indent.
export const rangesMerge = (text: string, moves: readonly RangeMove[], path: string): string => {
  const merged = jsonObjectOf(text, path);

  for (const { name, to } of moves) {
    const dependencies = objectAt(merged, 'dependencies', path);
    const field = Object.hasOwn(dependencies, name) ? 'dependencies' : 'devDependencies';

    merged[field] = withRange(objectAt(merged, field, path), name, to);
  }

  const indent = /^[\t ]+/mu.exec(text)?.[0] ?? '  ';
  const written = JSON.stringify(merged, null, indent);

  return `${written}\n`;
};
