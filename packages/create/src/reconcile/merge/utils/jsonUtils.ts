import { isEqual } from 'es-toolkit';

import { isJsonObject } from '@utils/objectUtils';

export const jsonObjectOf = (text: string, path: string): object => {
  const parsed: unknown = JSON.parse(text);

  if (!isJsonObject(parsed)) {
    throw new TypeError(`${path} must hold an object`);
  }

  return parsed;
};

// An absent key reads as empty.
export const objectAt = (value: object, key: string, path: string): object => {
  const entries = new Map<string, unknown>(Object.entries(value));
  const field = entries.has(key) ? entries.get(key) : {};

  if (!isJsonObject(field)) {
    throw new TypeError(`${key} in ${path} must hold an object`);
  }

  return field;
};

// The project's values win and keep their place; what it lacks goes after them.
export const filledWith = (theirs: object, ours: object): object => {
  const filled = {
    ...theirs,
    ...ours,
    ...theirs,
  };

  return filled;
};

// A file the merge leaves as it was keeps its bytes.
export const mergedTextOf = (text: string, parsed: object, merged: object): string => {
  return isEqual(parsed, merged) ? text : `${JSON.stringify(merged, null, 2)}\n`;
};
