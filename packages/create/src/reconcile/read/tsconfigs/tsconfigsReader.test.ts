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

import { type Tree } from '../../../verify/constants';

import { tsconfigsReader } from './tsconfigsReader';

const TREE: Tree = {
  writes: [{
    path: 'tsconfig.json',
    content: '{ "compilerOptions": { "paths": { "@lib/*": ["./src/lib/*"], "@ui": ["./src/ui"] } } }',
    source: 'assemble/write/tsconfig',
  }],
  projects: [],
};

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-tsconfigs-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('reads every config the root one leads to, and the alias folders the project has', async () => {
  const files = {
    'base.json': '{}',
    'tsconfig.app.json': 'not json',
    'tsconfig.json': '{ "extends": "./base", "references": [{ "path": "./tsconfig.app.json" }, { "path": "./gone" }] }',
    'tsconfig.linteljs.json': '{ "files": [] }',
    'tsconfig.other.json': '{}',
  };
  const folder = join(root, 'src/lib');

  await mkdir(folder, { recursive: true });

  for (const [path, text] of Object.entries(files)) {
    await writeFile(join(root, path), text);
  }

  const { texts, folders } = await tsconfigsReader(root, TREE);
  const { 'tsconfig.other.json': unread, ...expected } = files;
  const read = Object.fromEntries(texts);

  expect(unread).toBe('{}');
  expect(read).toStrictEqual(expected);
  expect(folders).toStrictEqual(new Set(['src/lib']));
});

it('reads nothing where there is no tsconfig.json', async () => {
  const { texts, folders } = await tsconfigsReader(root, TREE);

  expect(texts.size).toBe(0);
  expect(folders.size).toBe(0);
});
