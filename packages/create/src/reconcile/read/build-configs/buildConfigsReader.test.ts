import {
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

import { buildConfigsReader } from './buildConfigsReader';

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-build-configs-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('reads the project\'s own spelling at the path of ours', async () => {
  await writeFile(join(root, 'vite.config.mjs'), 'mine\n');
  await writeFile(join(root, 'stylelint.config.mjs'), 'mine\n');

  const world = await buildConfigsReader(root, new Map([
    ['vite.config.ts', null],
    ['vitest.config.ts', null],
    ['stylelint.config.js', null],
    ['README.md', null],
  ]));

  expect([...world]).toStrictEqual([
    ['vite.config.ts', 'mine\n'],
    ['vitest.config.ts', null],
    ['stylelint.config.js', null],
    ['README.md', null],
  ]);
});

it('leaves a config the World holds', async () => {
  await writeFile(join(root, 'vite.config.js'), 'other\n');

  const world = await buildConfigsReader(root, new Map([['vite.config.ts', 'mine\n']]));

  expect([...world]).toStrictEqual([['vite.config.ts', 'mine\n']]);
});

it.each([
  ['next.config.mjs', 'next.config.ts'],
  ['astro.config.mjs', 'astro.config.cjs'],
  ['vitest.config.ts', 'vitest.config.mts'],
  ['jest.config.js', 'jest.config.cts'],
])('reads for %s the %s of the project', async (path, own) => {
  await writeFile(join(root, own), 'mine\n');

  const world = await buildConfigsReader(root, new Map([[path, null]]));

  expect([...world]).toStrictEqual([[path, 'mine\n']]);
});

it('takes no file at the root for a starter file or a config in a folder', async () => {
  await writeFile(join(root, 'index.js'), 'mine\n');
  await writeFile(join(root, 'app.config.js'), 'mine\n');

  const world = await buildConfigsReader(root, new Map([
    ['index.html', null],
    ['src/app/app.config.ts', null],
  ]));

  expect([...world]).toStrictEqual([
    ['index.html', null],
    ['src/app/app.config.ts', null],
  ]);
});

it('takes the spelling a tool looks for first', async () => {
  await writeFile(join(root, 'jest.config.mjs'), 'second\n');
  await writeFile(join(root, 'jest.config.js'), 'first\n');

  const world = await buildConfigsReader(root, new Map([['jest.config.ts', null]]));

  expect([...world]).toStrictEqual([['jest.config.ts', 'first\n']]);
});
