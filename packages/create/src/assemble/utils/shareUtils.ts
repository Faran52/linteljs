import {
  isEqual,
  isString,
  uniqWith,
} from 'es-toolkit';

import {
  MANAGER_FLOORS,
  NODE_FLOOR,
} from '@config/constants';
import { type Host } from '@config/types';

export type ShareValue = string | number | boolean | null | ShareValue[] | Share;

// A drawer's `share.json`: what it adds to the files the assembler generates. A mapped type, since a `Record`
// alias cannot refer to itself.
export type Share = { [key in string]: ShareValue };

export interface ShareMerge {
  merged: Share;
  clashes: string[];
}

export const isShare = (value: unknown): value is Share => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

export const isInteger = (value: unknown): value is number => {
  return Number.isInteger(value);
};

// Objects merge deep and lists join without repeats, the left's keys and items first; one key at two different
// values is a clash, the left kept, unless the right overrides.
const mergeOf = (left: Share, right: Share, rightOverrides: boolean, at = ''): ShareMerge => {
  const merged: Share = { ...left };
  const clashes: string[] = [];

  for (const [key, value] of Object.entries(right)) {
    const current = left[key];
    const path = at === '' ? key : `${at}.${key}`;

    if (current === undefined || isEqual(current, value)) {
      merged[key] = value;
    }
    else if (Array.isArray(current) && Array.isArray(value)) {
      merged[key] = uniqWith([...current, ...value], isEqual);
    }
    else if (isShare(current) && isShare(value)) {
      const inner = mergeOf(current, value, rightOverrides, path);
      merged[key] = inner.merged;
      clashes.push(...inner.clashes);
    }
    else if (rightOverrides) {
      merged[key] = value;
    }
    else {
      clashes.push(`${path} is ${JSON.stringify(current)} in one drawer and ${JSON.stringify(value)} in another`);
    }
  }

  const result: ShareMerge = {
    merged,
    clashes,
  };

  return result;
};

export const shareMergeOf = (left: Share, right: Share): ShareMerge => {
  return mergeOf(left, right, false);
};

// The outermost folder: its keys and list items lead, and a value the folded share sets beats its own.
export const underlaidShare = (under: Share, over: Share): Share => {
  return mergeOf(under, over, true).merged;
};

// A clash is an authoring error.
export const mergedShare = (left: Share, right: Share): Share => {
  const { merged, clashes } = shareMergeOf(left, right);
  const [clash] = clashes;

  if (clash !== undefined) {
    throw new Error(clash);
  }

  return merged;
};

export const shareOf = (share: Share, key: string): Share => {
  const value = share[key];

  if (value === undefined) {
    return {};
  }

  if (!isShare(value)) {
    throw new Error(`share key ${key} must be an object`);
  }

  return value;
};

export const stringsOf = (share: Share, key: string): string[] => {
  const value = share[key];

  if (value === undefined) {
    return [];
  }

  if (!Array.isArray(value) || !value.every(isString)) {
    throw new Error(`share key ${key} must be a list of strings`);
  }

  return value;
};

export const stringRecordOf = (share: Share, key: string): Record<string, string> => {
  const entries = Object.entries(shareOf(share, key));
  const strings = entries
    .filter((entry): entry is [string, string] => {
      return isString(entry[1]);
    });

  if (strings.length !== entries.length) {
    throw new Error(`share key ${key} must map names to strings`);
  }

  return Object.fromEntries(strings);
};

export const stringOf = (share: Share, key: string): string => {
  const value = share[key];

  if (!isString(value)) {
    throw new Error(`share key ${key} must be a string`);
  }

  return value;
};

// Exclusions take exact versions only, so a single caret, tilde or exact pin gives its lowest version.
const SINGLE_VERSION = /^[~^]?(\d+\.\d+\.\d+(?:-[\w.]+)?)$/u;

// Each package the release age gate lets through, as `name@version`, sorted.
export const releaseAgeExcludedOf = (share: Share, versions: Readonly<Record<string, string>>): string[] => {
  return stringsOf(share, 'releaseAgeExclude')
    .toSorted((left, right) => {
      return left.localeCompare(right, 'en');
    })
    .map((name) => {
      const range = versions[name];

      if (range === undefined) {
        throw new Error(`${name} has no version`);
      }

      const version = SINGLE_VERSION.exec(range)?.[1];

      if (version === undefined) {
        throw new Error(`${name} pins ${range}, not a single version`);
      }

      return `${name}@${version}`;
    });
};

// The ranges a share pins for its own project, over the shared ones.
export const pinnedVersionsOf = (share: Share): Record<string, string> => {
  return stringRecordOf(share, 'versions');
};

// Every dependency the shares install at its version, sorted; a name several shares install is listed once, and one a
// share pins stays out of its part, since the catalog holds one version per package.
export const catalogOf = (
  shares: readonly Share[],
  versions: Readonly<Record<string, string>>,
): Record<string, string> => {
  const names = shares
    .flatMap((share) => {
      const pins = pinnedVersionsOf(share);
      const installed = [...stringsOf(share, 'dependencies'), ...stringsOf(share, 'devDependencies')];

      return installed
        .filter((name) => {
          return !Object.hasOwn(pins, name);
        });
    });
  const entries = names
    .toSorted((left, right) => {
      return left.localeCompare(right);
    })
    .map((name) => {
      const version = versions[name];

      if (version === undefined) {
        throw new Error(`${name} has no version`);
      }

      const entry: [string, string] = [name, version];

      return entry;
    });

  return Object.fromEntries(entries);
};

// Bun reads its catalog from the root package.json, beside the workspace globs.
export const workspacesCataloguedOf = (share: Share, catalog: Readonly<Record<string, string>>): Share => {
  const rootPackage = shareOf(share, 'package');
  const workspaces = {
    packages: stringsOf(rootPackage, 'workspaces'),
    catalog,
  };
  const catalogued = {
    ...share,
    package: {
      ...rootPackage,
      workspaces,
    },
  };

  return catalogued;
};

// The manager and node the project was made with. No bun `packageManager`: neither corepack nor pnpm's switch
// knows bun.
export const hostRecordedOf = (share: Share, host: Host): Share => {
  const manager = host.packageManager;
  const recorded = {
    ...share,
    package: {
      ...shareOf(share, 'package'),
      ...(manager === 'bun' ? {} : { packageManager: `${manager}@${host.packageManagerVersion}` }),
      engines: {
        node: `>=${NODE_FLOOR}`,
        [manager]: `>=${MANAGER_FLOORS[manager]}`,
      },
      devEngines: {
        packageManager: {
          name: manager,
          onFail: 'error',
        },
      },
    },
  };

  return recorded;
};
