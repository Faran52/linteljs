import { join } from 'node:path';

import { entryExists } from '@disk';
import { runSpawn } from '@spawns';

import { TSCONFIG } from '../../../run/tsconfig/constants';
import { COMPILERS, UNLISTED } from '../constants';

const compilerIn = async (root: string): Promise<string | undefined> => {
  for (const path of COMPILERS) {
    const compiler = join(root, path);
    const isPresent = await entryExists(compiler);

    if (isPresent) {
      return compiler;
    }
  }

  return undefined;
};

// Each file of the project its own TypeScript reads under the root config, imports among them, and null where it cannot
// say.
export const listedIn = async (root: string): Promise<string[] | null> => {
  const compiler = await compilerIn(root);

  if (compiler === undefined) {
    return null;
  }

  const args = [
    compiler,
    '-p',
    join(root, TSCONFIG),
    '--listFilesOnly',
  ];
  const { output } = await runSpawn('node', args, root, 'capture');
  const start = `${root.replaceAll('\\', '/')}/`;
  const files = output
    .split(/\r?\n/u)
    .filter((line) => {
      return line.startsWith(start);
    })
    .map((line) => {
      return line.slice(start.length);
    });

  return UNLISTED.test(output) ? null : files;
};
