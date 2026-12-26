import {
  mkdir,
  mkdtemp,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { onTestFinished } from 'vitest';

// A project folder with this version of `solid-js` installed, or none, removed when the test ends.
export const rootWithSolid = async (version?: string): Promise<string> => {
  const prefix = join(tmpdir(), 'linteljs-solid-');
  const directory = await mkdtemp(prefix);
  const root = await realpath(directory);

  onTestFinished(async () => {
    await rm(root, { recursive: true, force: true });
  });

  if (version !== undefined) {
    const solidRoot = join(root, 'node_modules/solid-js');
    const manifest = JSON.stringify({ name: 'solid-js', version });

    await mkdir(solidRoot, { recursive: true });
    await writeFile(join(solidRoot, 'package.json'), manifest);
  }

  return root;
};
