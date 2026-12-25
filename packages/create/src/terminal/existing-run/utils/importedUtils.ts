import { join } from 'node:path';

import { textOf } from '@utils/contentUtils';

import { readIfPresent } from '@disk';
import { LINT_SCOPES } from '@reconcile/merge/package-json/constants';
import { packagesOf, textsIn } from '@reconcile/run/needs/needsRun';
import { CODE } from '@reconcile/run/source/constants';
import { type World } from '@reconcile/types';

import { manifestIn, packagesIn } from '../../utils/manifestUtils';
import { IMPORTED, LINT_CONFIG_FILE } from '../constants';

// The lint libraries package.json lists that code outside a lint config imports, as a project's own rule does.
export const importedLintPackages = async (
  root: string,
  world: World,
  tracked: readonly string[],
): Promise<string[]> => {
  const manifest = manifestIn(world);
  const packages = packagesIn(manifest);
  const listed = Object.keys(packages)
    .filter((name) => {
      return LINT_SCOPES
        .some((scope) => {
          return name.startsWith(scope);
        });
    });

  if (listed.length === 0) {
    return [];
  }

  const code = tracked
    .filter((path) => {
      return CODE.test(path) && !LINT_CONFIG_FILE.test(path);
    });
  const imported = new Set<string>();

  for (const path of code) {
    const text = await readIfPresent(join(root, path));
    const paths = textsIn(textOf(text), IMPORTED);

    for (const name of packagesOf(paths)) {
      imported.add(name);
    }
  }

  const found = [...imported]
    .filter((name) => {
      return listed.includes(name);
    });

  return found;
};
