import { isJsonObject } from '@utils/objectUtils';

import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';

import {
  JSON_TYPES,
  KEPT,
  SPREAD,
  SUPERSEDED,
} from './constants';

type Json = null | boolean | number | string | object;

type Manifest = Map<string, Json>;

// JSON.parse builds only these, so every entry passes.
const isJsonEntry = (entry: [string, unknown]): entry is [string, Json] => {
  return JSON_TYPES.has(typeof entry[1]);
};

const manifestOf = (value: object): Manifest => {
  const entries = Object.entries(value)
    .filter(isJsonEntry);

  return new Map(entries);
};

const parsedOf = (text: string): Manifest => {
  const parsed: unknown = JSON.parse(text);

  if (!isJsonObject(parsed)) {
    throw new TypeError('package.json must hold an object');
  }

  return manifestOf(parsed);
};

const ownOf = (world: Manifest): Manifest => {
  const own = new Map(world);
  const devDependencies = own.get('devDependencies');

  own.delete('linteljs');

  if (isJsonObject(devDependencies)) {
    const kept = manifestOf(devDependencies);

    for (const name of SUPERSEDED) {
      kept.delete(name);
    }

    own.set('devDependencies', Object.fromEntries(kept));
  }

  return own;
};

const fieldOf = (key: string, own: Manifest, value: Json): Json => {
  const current = own.get(key);

  if (KEPT.includes(key) && current !== undefined) {
    return current;
  }

  if (SPREAD.includes(key) && isJsonObject(current) && isJsonObject(value)) {
    const joined = {
      ...current,
      ...value,
    };

    return joined;
  }

  return value;
};

// The project's fields keep their place; the Tree's fields replace or join them.
export const packageJsonMerge = (world: string, tree: string): string => {
  const parsed = parsedOf(world);
  const own = ownOf(parsed);
  const wanted = parsedOf(tree);

  for (const [key, value] of wanted) {
    own.set(key, fieldOf(key, own, value));
  }

  const merged = Object.fromEntries(own);

  return serializedPackageJson(merged);
};
