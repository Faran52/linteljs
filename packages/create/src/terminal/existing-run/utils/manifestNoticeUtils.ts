import { omit } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { type Share, stringRecordOf } from '@assemble/utils/shareUtils';
import { type Change, type World } from '@reconcile/types';
import { jsonObjectOf } from '@reconcile/utils/jsonUtils';

export type Strings = Record<string, string>;

export const MANIFEST = 'package.json';

export const packagesIn = (manifest: Share): Strings => {
  const packages: Strings = {
    ...stringRecordOf(manifest, 'devDependencies'),
    ...stringRecordOf(manifest, 'dependencies'),
  };

  return packages;
};

const noticeOf = (title: string, before: Strings, after: Strings): string[] => {
  const lines = Object.entries(before)
    .filter(([name, value]) => {
      return after[name] !== value;
    })
    .map(([name, value]) => {
      const { [name]: now = 'removed' } = after;

      return `\n    ${name}: ${value} -> ${now}`;
    });
  const notices = lines.length === 0 ? [] : [`${title}${lines.join('')}`];

  return notices;
};

// What the merge changed of the project's own in package.json, since a merged file keeps no `.bak`. A package the run
// names elsewhere, with its reason, is `said`.
export const manifestNoticesOf = (
  world: World,
  changes: readonly Change[],
  said: readonly string[] = [],
): string[] => {
  const current = world.get(MANIFEST);

  return changes
    .flatMap((change) => {
      if (change.kind !== 'update' || change.path !== MANIFEST) {
        return [];
      }

      const before = jsonObjectOf(textOf(current), MANIFEST);
      const after = jsonObjectOf(textOf(change.content), MANIFEST);
      const scripts = noticeOf(
        'package.json scripts changed:',
        stringRecordOf(before, 'scripts'),
        stringRecordOf(after, 'scripts'),
      );
      const unsaid = omit(packagesIn(before), said);
      const packages = noticeOf('package.json packages changed:', unsaid, packagesIn(after));
      const notices = [...scripts, ...packages];

      return notices;
    });
};
