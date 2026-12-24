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

import { gitSpawn } from '@spawns';

import { trackedPaths } from './trackedUtils';

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-tracked-');

  root = await mkdtemp(prefix);
  await mkdir(join(root, 'app'));
  await writeFile(join(root, '.gitignore'), 'out.ts\n');
  await writeFile(join(root, 'out.ts'), '');
  await writeFile(join(root, 'app', 'page one.ts'), '');
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('lists what git would track, less what .gitignore names', async () => {
  gitSpawn(['init'], { cwd: root });
  gitSpawn(['add', '.gitignore'], { cwd: root });

  const paths = await trackedPaths(root);

  expect(paths).toStrictEqual(['app/page one.ts', '.gitignore']);
});

it('lists every file where there is no repository', async () => {
  const paths = await trackedPaths(root);

  expect(paths).toStrictEqual([
    '.gitignore',
    'app/page one.ts',
    'out.ts',
  ]);
});
