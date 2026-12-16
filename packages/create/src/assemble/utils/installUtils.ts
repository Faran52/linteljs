import { type PackageManager } from '@config/types';

import {
  isShare,
  type Share,
  shareOf,
  stringOf,
  stringsOf,
} from './shareUtils';

export interface Override {
  parent: string;
  name: string;
  version: string;
}

// Each dependency the share pins under one parent, at its catalog version, sorted by parent then name.
export const overridesOf = (share: Share, versions: Readonly<Record<string, string>>): Override[] => {
  const value = share['overrides'];

  if (value === undefined) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw new Error('share key overrides must be a list');
  }

  return value
    .map((item) => {
      if (!isShare(item)) {
        throw new Error('share key overrides must list objects');
      }

      const name = stringOf(item, 'name');
      const version = versions[name];

      if (version === undefined) {
        throw new Error(`${name} has no version`);
      }

      const override: Override = {
        parent: stringOf(item, 'parent'),
        name,
        version,
      };

      return override;
    })
    .toSorted((left, right) => {
      return left.parent.localeCompare(right.parent, 'en') || left.name.localeCompare(right.name, 'en');
    });
};

// The packages whose install scripts may run, sorted.
export const allowedBuildsOf = (share: Share): string[] => {
  return stringsOf(share, 'allowBuilds')
    .toSorted((left, right) => {
      return left.localeCompare(right, 'en');
    });
};

const nestedOf = (overrides: readonly Override[]): Share => {
  const nested: Record<string, Record<string, string>> = {};

  for (const {
    parent,
    name,
    version,
  } of overrides) {
    nested[parent] = {
      ...nested[parent],
      [name]: version,
    };
  }

  const fields = { overrides: nested };

  return fields;
};

const resolutionsOf = (overrides: readonly Override[]): Share => {
  const entries = overrides
    .map(({
      parent,
      name,
      version,
    }) => {
      const entry: [string, string] = [`${parent}/${name}`, version];

      return entry;
    });

  const fields = { resolutions: Object.fromEntries(entries) };

  return fields;
};

// pnpm reads its own from pnpm-workspace.yaml. Bun reads a nested override from 1.4; an older one warns and skips it.
const OVERRIDE_FIELDS: Record<Exclude<PackageManager, 'pnpm'>, (overrides: readonly Override[]) => Share> = {
  npm: nestedOf,
  yarn: resolutionsOf,
  bun: nestedOf,
};

const overrideFieldsOf = (
  share: Share,
  versions: Readonly<Record<string, string>>,
  manager: PackageManager,
): Share => {
  const overrides = overridesOf(share, versions);

  if (manager === 'pnpm' || overrides.length === 0) {
    return {};
  }

  return OVERRIDE_FIELDS[manager](overrides);
};

// npm 12 blocks an unlisted install script; bun runs the listed ones alone. Yarn's `enableScripts` covers all.
const allowedBuildFieldsOf = (share: Share, manager: PackageManager): Share => {
  const allowed = allowedBuildsOf(share);

  if (allowed.length === 0) {
    return {};
  }

  if (manager === 'bun') {
    const trusted = { trustedDependencies: allowed };

    return trusted;
  }

  if (manager !== 'npm') {
    return {};
  }

  const entries = allowed
    .map((name) => {
      const entry: [string, boolean] = [name, true];

      return entry;
    });
  const fields = { allowScripts: Object.fromEntries(entries) };

  return fields;
};

// The install settings a manager reads from the root package.json alone, so a monorepo's root carries its project's.
export const installRecordedOf = (
  rootShare: Share,
  projectShare: Share,
  versions: Readonly<Record<string, string>>,
  manager: PackageManager,
): Share => {
  const recorded = {
    ...rootShare,
    package: {
      ...shareOf(rootShare, 'package'),
      ...overrideFieldsOf(projectShare, versions, manager),
      ...allowedBuildFieldsOf(projectShare, manager),
    },
  };

  return recorded;
};
