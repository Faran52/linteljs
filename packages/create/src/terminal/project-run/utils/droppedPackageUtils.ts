import { posix } from 'node:path';

import { textOf } from '@utils/contentUtils';

import { stringRecordOf } from '@assemble/utils/shareUtils';
import { type Change, type World } from '@reconcile/types';
import { jsonObjectOf } from '@reconcile/utils/jsonUtils';

const packagesIn = (text: string, path: string): Record<string, string> => {
  const manifest = jsonObjectOf(text, path);
  const packages: Record<string, string> = {
    ...stringRecordOf(manifest, 'devDependencies'),
    ...stringRecordOf(manifest, 'dependencies'),
  };

  return packages;
};

// The packages the merge takes out of each package.json the directory had, which keeps no `.bak`.
export const droppedPackageNoticesOf = (world: World, changes: readonly Change[]): string[] => {
  return changes
    .flatMap((change) => {
      const { kind, path } = change;

      if (kind !== 'update' || posix.basename(path) !== 'package.json') {
        return [];
      }

      const current = textOf(world.get(path));
      const before = packagesIn(current, path);
      const after = packagesIn(textOf(change.content), path);
      const lines = Object.entries(before)
        .filter(([name]) => {
          return !Object.hasOwn(after, name);
        })
        .map(([name, version]) => {
          return `\n    ${name}: ${version}`;
        });
      const title = `${path} packages removed, which the linteljs setup replaces. Put back any your code uses:`;
      const notices = lines.length === 0 ? [] : [`${title}${lines.join('')}`];

      return notices;
    });
};
