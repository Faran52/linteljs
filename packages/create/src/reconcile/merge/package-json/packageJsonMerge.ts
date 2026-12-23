import { uniq } from 'es-toolkit';

import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';
import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';

import { jsonObjectOf } from '../../utils/jsonUtils';

import {
  KEPT,
  SPREAD,
  SUPERSEDED,
  UNITED,
} from './constants';

type Manifest = Map<string, ShareValue>;

const ownOf = (theirs: Share): Manifest => {
  const own: Manifest = new Map(Object.entries(theirs));
  const devDependencies = own.get('devDependencies');

  own.delete('linteljs');

  if (isShare(devDependencies)) {
    const entries = Object.entries(devDependencies);
    const kept = new Map(entries);

    for (const name of SUPERSEDED) {
      kept.delete(name);
    }

    own.set('devDependencies', Object.fromEntries(kept));
  }

  return own;
};

const unionOf = (current: ShareValue | undefined, value: ShareValue): ShareValue => {
  if (Array.isArray(current) && Array.isArray(value)) {
    return uniq([...current, ...value]);
  }

  if (!isShare(current) || !isShare(value)) {
    return value;
  }

  const entries = Object.entries(value)
    .map(([key, item]) => {
      const entry: [string, ShareValue] = [key, unionOf(current[key], item)];

      return entry;
    });
  const joined = {
    ...current,
    ...Object.fromEntries(entries),
  };

  return joined;
};

const fieldOf = (key: string, own: Manifest, value: ShareValue): ShareValue => {
  const current = own.get(key);

  if (KEPT.includes(key) && current !== undefined) {
    return current;
  }

  if (SPREAD.includes(key) && isShare(current) && isShare(value)) {
    const joined = {
      ...current,
      ...value,
    };

    return joined;
  }

  return UNITED.includes(key) ? unionOf(current, value) : value;
};

// The project's fields keep their place; the Tree's fields replace or join them.
export const packageJsonMerge = (world: string, tree: string, path: string): string => {
  const theirs = jsonObjectOf(world, path);
  const own = ownOf(theirs);
  const ours = jsonObjectOf(tree, path);

  for (const [key, value] of Object.entries(ours)) {
    own.set(key, fieldOf(key, own, value));
  }

  const merged = Object.fromEntries(own);

  return serializedPackageJson(merged);
};
