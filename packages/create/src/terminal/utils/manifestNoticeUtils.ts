import { posix } from 'node:path';

import {
  isEqual,
  isString,
  omit,
  pick,
} from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import {
  isShare,
  type Share,
  type ShareValue,
} from '@assemble/utils/shareUtils';
import { UNITED } from '@reconcile/merge/package-json/constants';
import { supersededIn } from '@reconcile/merge/pnpm-workspace/pnpmWorkspaceMerge';
import { MANIFEST } from '@reconcile/run/standard/constants';
import { isDefaultCatalog, type Ranges } from '@reconcile/run/utils/moveUtils';
import { type Change, type World } from '@reconcile/types';
import { jsonObjectOf } from '@reconcile/utils/jsonUtils';
import { catalogRangesIn, pnpmCatalogIn } from '@reconcile/utils/workspaceCatalogUtils';
import { contentAfter } from '@reconcile/utils/worldUtils';

import { PNPM_SETTINGS } from '../constants';

const recordOf = (value: ShareValue | undefined): Share => {
  return isShare(value) ? value : {};
};

const shownOf = (value: ShareValue): string => {
  return isString(value) ? value : JSON.stringify(value);
};

// `catalog:` with the version it stands for.
const nowOf = (name: string, now: ShareValue | undefined, catalogOf: () => Ranges): string => {
  if (now === undefined) {
    return 'removed';
  }

  const held = isDefaultCatalog(now) ? catalogOf().get(name) : undefined;
  const shown = shownOf(now);

  return held === undefined ? shown : `${shown} (${held})`;
};

const linesOf = (before: Share, after: Share, catalogOf: () => Ranges, at = ''): string[] => {
  return Object.entries(before)
    .flatMap(([key, value]) => {
      const path = `${at}${key}`;
      const { [key]: now } = after;

      if (isShare(value)) {
        const inner = recordOf(now);

        return linesOf(value, inner, catalogOf, `${path}.`);
      }

      const shown = nowOf(key, now, catalogOf);
      const lines = isEqual(value, now) ? [] : [`${path}: ${shownOf(value)} -> ${shown}`];

      return lines;
    });
};

const noticeOf = (title: string, before: Share, after: Share, catalogOf: () => Ranges): string[] => {
  const lines = linesOf(before, after, catalogOf);
  const notice = [`${title}:`, ...lines].join('\n    ');
  const notices = lines.length === 0 ? [] : [notice];

  return notices;
};

const packagesOf = (manifest: Share): Share => {
  const packages: Share = {
    ...recordOf(manifest['devDependencies']),
    ...recordOf(manifest['dependencies']),
  };

  return packages;
};

// Everything but the scripts and packages. The merge only adds to the lists of a united field, so of those the catalog
// alone counts; a package in both dependency fields shows its second version here.
const fieldsOf = (manifest: Share, said: ReadonlySet<string>): Share => {
  const {
    dependencies,
    devDependencies,
    workspaces,
  } = manifest;
  const runtime = Object.keys(recordOf(dependencies));
  const development = recordOf(devDependencies);
  const twice = pick(development, runtime);
  const joined = recordOf(workspaces);
  const fields: Share = {
    ...omit(manifest, [
      'scripts',
      'dependencies',
      ...UNITED,
    ]),
    devDependencies: omit(twice, [...said]),
    workspaces: pick(joined, ['catalog']),
  };

  return fields;
};

// What the merge may replace or drop of pnpm's settings.
const settingsOf = (text: string): Share => {
  const superseded = supersededIn(text, PNPM_SETTINGS);
  const catalog = pnpmCatalogIn(text);
  const settings: Share = {
    catalog: Object.fromEntries(catalog),
    ...(superseded === undefined ? {} : { ignoredBuiltDependencies: superseded }),
  };

  return settings;
};

const worldAfter = (world: World, changes: readonly Change[]): World => {
  const written = changes
    .map(({ path }) => {
      const entry: [string, string] = [path, contentAfter(world, changes, path)];

      return entry;
    });

  return new Map([...world, ...written]);
};

// What the merge changed of the project's own in each package.json and in pnpm's settings, since a merged file keeps no
// `.bak`. A package the run names elsewhere, with its reason, is `said`.
export const manifestNoticesOf = (
  world: World,
  changes: readonly Change[],
  said: ReadonlySet<string> = new Set(),
  removedAdvice = '',
): string[] => {
  const finished = worldAfter(world, changes);

  // Read only for a `catalog:`, since a catalog no project uses may be one it would refuse.
  const catalogOf = (): Ranges => {
    return catalogRangesIn(finished);
  };

  return changes
    .flatMap((change) => {
      if (change.kind !== 'update') {
        return [];
      }

      const { path } = change;

      if (path === PNPM_SETTINGS) {
        const text = textOf(world.get(path));
        const merged = textOf(change.content);
        const own = settingsOf(text);
        const settings = settingsOf(merged);

        return noticeOf(`${path} fields changed`, own, settings, catalogOf);
      }

      if (posix.basename(path) !== MANIFEST) {
        return [];
      }

      const current = textOf(world.get(path));
      const before = jsonObjectOf(current, path);
      const after = jsonObjectOf(textOf(change.content), path);
      const scripts = recordOf(before['scripts']);
      const scriptsAfter = recordOf(after['scripts']);
      const unsaid = omit(packagesOf(before), [...said]);
      const packages = packagesOf(after);
      const isRemoving = Object.keys(unsaid)
        .some((name) => {
          return !Object.hasOwn(packages, name);
        });
      const fields = fieldsOf(before, said);
      const advice = isRemoving ? removedAdvice : '';
      const notices = [
        ...noticeOf(`${path} scripts changed`, scripts, scriptsAfter, catalogOf),
        ...noticeOf(`${path} packages changed${advice}`, unsaid, packages, catalogOf),
        ...noticeOf(`${path} fields changed`, fields, after, catalogOf),
      ];

      return notices;
    });
};
