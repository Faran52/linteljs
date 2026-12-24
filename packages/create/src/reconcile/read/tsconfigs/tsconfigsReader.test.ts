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

it.each<[string, Record<string, string>, string[] | null]>([
  [
    'what TypeScript reads under a root config',
    { 'tsconfig.json': '{}' },
    ['listed.ts'],
  ],
  [
    'nothing under a solution, whose configs say it themselves',
    {
      'tsconfig.json': '{ "files": [], "references": [{ "path": "./tsconfig.app.json" }] }',
      'tsconfig.app.json': '{}',
    },
    [],
  ],
  [
    'null where a config it leads to is not there yet',
    { 'tsconfig.json': '{ "files": [], "references": [{ "path": "./.nuxt/tsconfig.app.json" }] }' },
    null,
  ],
  [
    'nothing under a config no tool can read',
    { 'tsconfig.json': 'broken' },
    [],
  ],
])('lists %s', async (_, files, expected) => {
  const folder = join(root, 'node_modules/typescript/bin');

  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, 'tsc'), "console.log(process.argv[3].replace('tsconfig.json', 'listed.ts'));\n");

  for (const [path, text] of Object.entries(files)) {
    await writeFile(join(root, path), text);
  }

  const { listed } = await tsconfigsReader(root, TREE);

  expect(listed).toStrictEqual(expected);
});

it('leaves unread a config that is not UTF-8, which it could not write back', async () => {
  const bytes = Buffer.from('{ "extends": "./base", "include": ["caf\u00E9"] }', 'latin1');

  await writeFile(join(root, 'tsconfig.json'), bytes);
  await writeFile(join(root, 'base.json'), '{}');

  const { texts } = await tsconfigsReader(root, TREE);

  expect(texts.size).toBe(0);
});

it.each([
  ['its text where the project has one', '{ "include": ["src"] }'],
  ['null where it has none', null],
])('answers the build config with %s', async (_, text) => {
  if (text !== null) {
    await writeFile(join(root, 'tsconfig.build.json'), text);
  }

  const { build } = await tsconfigsReader(root, TREE);

  expect(build).toBe(text);
});
