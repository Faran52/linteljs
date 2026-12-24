import { difference, omit } from 'es-toolkit';

import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';
import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';

import { jsonObjectOf } from '../../utils/jsonUtils';
import { unionOf } from '../../utils/unionUtils';

import {
  KEPT,
  LINT_CONFIGS,
  SPREAD,
  SUPERSEDED,
  UNITED,
} from './constants';

type Manifest = Map<string, ShareValue>;

// A superseded package the Tree lists is one the project still needs, and keeps its place.
const ownOf = (theirs: Share, listed: ShareValue | undefined): Manifest => {
  const own: Manifest = new Map(Object.entries(theirs));
  const dependencies = own.get('dependencies');
  const devDependencies = own.get('devDependencies');

  own.delete('linteljs');

  if (isShare(dependencies)) {
    own.set('dependencies', omit(dependencies, LINT_CONFIGS));
  }

  if (isShare(devDependencies)) {
    const dropped = isShare(listed) ? difference(SUPERSEDED, Object.keys(listed)) : SUPERSEDED;

    own.set('devDependencies', omit(devDependencies, dropped));
  }

  return own;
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

  if (!UNITED.includes(key)) {
    return value;
  }

  return unionOf(current, value, (_theirs, ours) => {
    return ours;
  });
};

// The project's fields keep their place; the Tree's fields replace or join them.
export const packageJsonMerge = (world: string, tree: string, path: string): string => {
  const theirs = jsonObjectOf(world, path);
  const ours = jsonObjectOf(tree, path);
  const own = ownOf(theirs, ours['devDependencies']);

  for (const [key, value] of Object.entries(ours)) {
    own.set(key, fieldOf(key, own, value));
  }

  const merged = Object.fromEntries(own);

  return serializedPackageJson(merged);
};
