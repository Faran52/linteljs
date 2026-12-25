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
import { type Change, type World } from '@reconcile/types';
import {
  catalogEntriesIn,
  type CatalogEntry,
  catalogsIn,
  defaultRangesOf,
  heldRangeOf,
} from '@reconcile/utils/catalogUtils';
import { jsonObjectOf } from '@reconcile/utils/jsonUtils';
import { worldAfter } from '@reconcile/utils/worldUtils';

import { PNPM_SETTINGS } from '../constants';

interface Catalogs {
  readonly before: readonly CatalogEntry[];
  readonly after: readonly CatalogEntry[];
}

const recordOf = (value: ShareValue | undefined): Share => {
  return isShare(value) ? value : {};
};

// `catalog:` with the version it stands for.
const shownOf = (name: string, value: ShareValue, catalogs: readonly CatalogEntry[]): string => {
  const held = heldRangeOf(catalogs, name, value);
  const shown = isString(value) ? value : JSON.stringify(value);

  return held === undefined ? shown : `${shown} (${held})`;
};

const linesOf = (before: Share, after: Share, catalogs: Catalogs, at = ''): string[] => {
  return Object.entries(before)
    .flatMap(([key, value]) => {
      const path = `${at}${key}`;
      const { [key]: now } = after;

      if (isShare(value)) {
        const inner = recordOf(now);

        return linesOf(value, inner, catalogs, `${path}.`);
      }

      const was = shownOf(key, value, catalogs.before);
      const shown = now === undefined ? 'removed' : shownOf(key, now, catalogs.after);
      const lines = isEqual(value, now) ? [] : [`${path}: ${was} -> ${shown}`];

      return lines;
    });
};

const noticeOf = (title: string, before: Share, after: Share, catalogs: Catalogs): string[] => {
  const lines = linesOf(before, after, catalogs);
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
  const catalog = defaultRangesOf(catalogEntriesIn(text, PNPM_SETTINGS));
  const settings: Share = {
    catalog: Object.fromEntries(catalog),
    ...(superseded === undefined ? {} : { ignoredBuiltDependencies: superseded }),
  };

  return settings;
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
  const catalogs: Catalogs = {
    before: catalogsIn(world),
    after: catalogsIn(finished),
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

        return noticeOf(`${path} fields changed`, own, settings, catalogs);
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
        ...noticeOf(`${path} scripts changed`, scripts, scriptsAfter, catalogs),
        ...noticeOf(`${path} packages changed${advice}`, unsaid, packages, catalogs),
        ...noticeOf(`${path} fields changed`, fields, after, catalogs),
      ];

      return notices;
    });
};
