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

it('takes the spelling a tool looks for first', async () => {
  await writeFile(join(root, 'jest.config.mjs'), 'second\n');
  await writeFile(join(root, 'jest.config.js'), 'first\n');

  const world = await buildConfigsReader(root, new Map([['jest.config.ts', null]]));

  expect([...world]).toStrictEqual([['jest.config.ts', 'first\n']]);
});
