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
  LINT_ONLY,
  LINT_SCOPES,
  SPREAD,
  SUPERSEDED,
  UNITED,
} from './constants';

type Manifest = Map<string, ShareValue>;

const isLintOnly = (name: string): boolean => {
  const isScoped = LINT_SCOPES
    .some((scope) => {
      return name.startsWith(scope);
    });

  return isScoped || LINT_ONLY.includes(name);
};

const isSuperseded = (name: string): boolean => {
  return isLintOnly(name) || SUPERSEDED.includes(name);
};

// A superseded package the Tree lists is one the project still needs, and keeps its place.
const keptOf = (own: Share, listed: ShareValue | undefined, isDropped: (name: string) => boolean): Share => {
  const entries = Object.entries(own)
    .filter(([name]) => {
      const isListed = isShare(listed) && Object.hasOwn(listed, name);

      return isListed || !isDropped(name);
    });

  return Object.fromEntries(entries);
};

const ownOf = (theirs: Share, ours: Share): Manifest => {
  const own: Manifest = new Map(Object.entries(theirs));
  const dependencies = own.get('dependencies');
  const devDependencies = own.get('devDependencies');

  own.delete('linteljs');

  if (isShare(dependencies)) {
    own.set('dependencies', keptOf(dependencies, ours['dependencies'], isLintOnly));
  }

  if (isShare(devDependencies)) {
    own.set('devDependencies', keptOf(devDependencies, ours['devDependencies'], isSuperseded));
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
  const own = ownOf(theirs, ours);

  for (const [key, value] of Object.entries(ours)) {
    own.set(key, fieldOf(key, own, value));
  }

  const merged = Object.fromEntries(own);

  return serializedPackageJson(merged);
};
