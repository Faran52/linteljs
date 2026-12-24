import { omit } from 'es-toolkit';

import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';

import {
  filledWith,
  jsonObjectOf,
  mergedTextOf,
  objectAt,
} from '../../utils/jsonUtils';
import { unionOf } from '../../utils/unionUtils';
import { SPREAD, UNITED } from '../package-json/constants';

const DEPENDENCY_FIELDS: readonly string[] = ['dependencies', 'devDependencies'];

const fieldOf = (key: string, current: ShareValue | undefined, value: ShareValue): ShareValue => {
  if (current === undefined) {
    return value;
  }

  if (SPREAD.includes(key) && isShare(current) && isShare(value)) {
    return filledWith(current, value);
  }

  if (!UNITED.includes(key)) {
    return current;
  }

  return unionOf(current, value, (held) => {
    return held;
  });
};

// A dependency the project moved to the other field is one it has.
const withoutHeld = (key: string, value: ShareValue, held: readonly string[]): ShareValue => {
  return DEPENDENCY_FIELDS.includes(key) && isShare(value) ? omit(value, held) : value;
};

// Every value the project has stays; the Tree adds the scripts, dependencies and fields it lacks.
export const packageJsonAdditionMerge = (world: string, tree: string, path: string): string => {
  const theirs = jsonObjectOf(world, path);
  const ours = jsonObjectOf(tree, path);
  const held = DEPENDENCY_FIELDS
    .flatMap((field) => {
      const dependencies = objectAt(theirs, field, path);

      return Object.keys(dependencies);
    });
  const added = Object.entries(ours)
    .map(([key, value]) => {
      const missing = withoutHeld(key, value, held);
      const entry: [string, ShareValue] = [key, fieldOf(key, theirs[key], missing)];

      return entry;
    });
  const merged: Share = {
    ...theirs,
    ...Object.fromEntries(added),
  };

  return mergedTextOf(world, theirs, merged);
};
