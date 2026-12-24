import { join, posix } from 'node:path';

import { readIfPresent } from '@disk';

import { type LintConfig } from '../../types';

// ESLint's own lookup order, so the first one present is the one it loads.
const SPELLINGS = [
  'eslint.config.js',
  'eslint.config.mjs',
  'eslint.config.cjs',
  'eslint.config.ts',
  'eslint.config.mts',
  'eslint.config.cts',
];

// The root's own, or those of the project in `dir`.
export const lintConfigsReader = async (root: string, dir?: string): Promise<LintConfig[]> => {
  const found: LintConfig[] = [];

  for (const spelling of SPELLINGS) {
    const path = dir === undefined ? spelling : posix.join(dir, spelling);
    const text = await readIfPresent(join(root, path));

    if (text !== null) {
      found.push({
        path,
        text,
      });
    }
  }

  return found;
};
