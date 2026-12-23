import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  it,
} from 'vitest';

import { lintConfigsReader } from './lintConfigsReader';

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-lint-configs-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('reads each spelling present, in the order ESLint looks for them', async () => {
  const names = [
    'eslint.config.cts',
    'eslint.config.ts',
    'eslint.config.mjs',
    'eslint.config.json',
  ];

  for (const name of names) {
    await writeFile(join(root, name), `${name}\n`);
  }

  const configs = await lintConfigsReader(root, '.');

  expect(configs).toStrictEqual([
    {
      path: 'eslint.config.mjs',
      text: 'eslint.config.mjs\n',
    },
    {
      path: 'eslint.config.ts',
      text: 'eslint.config.ts\n',
    },
    {
      path: 'eslint.config.cts',
      text: 'eslint.config.cts\n',
    },
  ]);
});

it('reads a project\'s own from its dir, and none where it has none', async () => {
  await mkdir(join(root, 'apps/web'), { recursive: true });
  await writeFile(join(root, 'apps/web/eslint.config.js'), 'web\n');

  const own = await lintConfigsReader(root, 'apps/web');
  const none = await lintConfigsReader(root, '.');

  expect(own).toStrictEqual([{
    path: 'apps/web/eslint.config.js',
    text: 'web\n',
  }]);

  expect(none).toStrictEqual([]);
});
