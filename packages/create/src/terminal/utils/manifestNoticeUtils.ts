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
import { MANIFEST } from '@reconcile/run/standard/constants';
import { type Change, type World } from '@reconcile/types';
import { jsonObjectOf } from '@reconcile/utils/jsonUtils';

const recordOf = (value: ShareValue | undefined): Share => {
  return isShare(value) ? value : {};
};

const shownOf = (value: ShareValue): string => {
  return isString(value) ? value : JSON.stringify(value);
};

const linesOf = (before: Share, after: Share, at = ''): string[] => {
  return Object.entries(before)
    .flatMap(([key, value]) => {
      const path = `${at}${key}`;
      const { [key]: now } = after;

      if (isShare(value)) {
        const inner = recordOf(now);

        return linesOf(value, inner, `${path}.`);
      }

      const shown = now === undefined ? 'removed' : shownOf(now);
      const lines = isEqual(value, now) ? [] : [`${path}: ${shownOf(value)} -> ${shown}`];

      return lines;
    });
};

const noticeOf = (title: string, before: Share, after: Share): string[] => {
  const lines = linesOf(before, after);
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
const fieldsOf = (manifest: Share, said: readonly string[]): Share => {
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
    devDependencies: omit(twice, said),
    workspaces: pick(joined, ['catalog']),
  };

  return fields;
};

// What the merge changed of the project's own in each package.json, since a merged file keeps no `.bak`. A package the
// run names elsewhere, with its reason, is `said`.
export const manifestNoticesOf = (
  world: World,
  changes: readonly Change[],
  said: readonly string[] = [],
  removedAdvice = '',
): string[] => {
  return changes
    .flatMap((change) => {
      const { kind, path } = change;

      if (kind !== 'update' || posix.basename(path) !== MANIFEST) {
        return [];
      }

      const current = textOf(world.get(path));
      const before = jsonObjectOf(current, path);
      const after = jsonObjectOf(textOf(change.content), path);
      const scripts = recordOf(before['scripts']);
      const scriptsAfter = recordOf(after['scripts']);
      const unsaid = omit(packagesOf(before), said);
      const packages = packagesOf(after);
      const isRemoving = Object.keys(unsaid)
        .some((name) => {
          return !Object.hasOwn(packages, name);
        });
      const fields = fieldsOf(before, said);
      const advice = isRemoving ? removedAdvice : '';
      const notices = [
        ...noticeOf(`${path} scripts changed`, scripts, scriptsAfter),
        ...noticeOf(`${path} packages changed${advice}`, unsaid, packages),
        ...noticeOf(`${path} fields changed`, fields, after),
      ];

      return notices;
    });
};
