import { isEqual } from 'es-toolkit';

import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';

import { type RangeEntry } from '../types';

// A string, with the colon after it where it is a key, or a bracket.
const TOKEN = /(?<quoted>"(?:\\.|[^"\\])*")(?<colon>\s*:)?|[[\]{}]/gu;

// Refuses rather than reads as empty, since the merged text would replace what the project wrote.
export const jsonObjectOf = (text: string, path: string): Share => {
  try {
    const parsed: unknown = JSON.parse(text);

    if (!isShare(parsed)) {
      throw new TypeError(`${path} must hold an object`);
    }

    return parsed;
  }
  catch (error) {
    if (error instanceof SyntaxError) {
      throw new SyntaxError(`${path} must be plain JSON, with no comments or trailing commas`, { cause: error });
    }

    throw error;
  }
};

// An absent key reads as empty.
export const objectAt = (value: Share, key: string, path: string): Share => {
  const field = Object.hasOwn(value, key) ? value[key] : {};

  if (!isShare(field)) {
    throw new TypeError(`${key} in ${path} must hold an object`);
  }

  return field;
};

// An absent key reads as empty.
export const listAt = (value: Share, key: string, path: string): ShareValue[] => {
  const field = Object.hasOwn(value, key) ? value[key] : [];

  if (!Array.isArray(field)) {
    throw new TypeError(`${key} in ${path} must hold a list`);
  }

  return field;
};

// The project's values win and keep their place; what it lacks goes after them.
export const filledWith = (theirs: Share, ours: Share): Share => {
  const filled: Share = {
    ...theirs,
    ...ours,
    ...theirs,
  };

  return filled;
};

// Each string of the text, with the keys down to it.
export const jsonEntriesOf = (text: string): RangeEntry[] => {
  const entries: RangeEntry[] = [];
  const parents: string[] = [];
  let key = '';

  for (const {
    0: token,
    index,
    groups,
  } of text.matchAll(TOKEN)) {
    const { quoted, colon } = groups ?? {};

    if (token === '{' || token === '[') {
      parents.push(key);
    }
    else if (quoted === undefined) {
      parents.pop();
    }
    else if (colon === undefined) {
      const range = quoted.slice(1, -1);
      const start = index + 1;

      entries.push({
        // The file itself is under no key.
        keys: [...parents.slice(1), key],
        range,
        start,
        end: start + range.length,
      });
    }
    else {
      key = quoted.slice(1, -1);
    }
  }

  return entries;
};

// In the indent the file has.
export const indentedAs = (text: string, value: Share): string => {
  const indent = /^[\t ]+/mu.exec(text)?.[0] ?? '  ';

  return `${JSON.stringify(value, null, indent)}\n`;
};

// A file the merge leaves as it was keeps its bytes.
export const mergedTextOf = (text: string, parsed: Share, merged: Share): string => {
  return isEqual(parsed, merged) ? text : `${JSON.stringify(merged, null, 2)}\n`;
};

// Null where all that is left is what we write under no name of ours, which is `shape`: the file held nothing else.
export const strippedTextOf = (text: string, parsed: Share, stripped: Share, shape: Share): string | null => {
  const isShapeAlone = Object.entries(stripped)
    .every(([key, value]) => {
      return isEqual(value, shape[key]);
    });

  if (isShapeAlone && !isEqual(parsed, stripped)) {
    return null;
  }

  return mergedTextOf(text, parsed, stripped);
};
