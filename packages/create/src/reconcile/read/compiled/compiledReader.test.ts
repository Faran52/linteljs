import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  it,
} from 'vitest';

import { type World } from '../../types';

import { compiledReader } from './compiledReader';

const worldOf = (devDependencies: Record<string, string>): World => {
  return new Map([['package.json', JSON.stringify({ devDependencies })]]);
};

const ON_FIVE = worldOf({ typescript: '~5.9.3' });

let root = '';

const filesWritten = async (files: Record<string, string>): Promise<string[]> => {
  for (const [path, text] of Object.entries(files)) {
    const file = join(root, path);

    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, text);
  }

  return Object.keys(files);
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-compiled-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it.each<[string, World]>([
  ['is on TypeScript 6', worldOf({ typescript: '^6.0.0' })],
  ['names no TypeScript', worldOf({})],
  ['has no package.json', new Map()],
])('reads nothing where the project %s', async (_, world) => {
  const read = await compiledReader(root, world, ['tsconfig.json']);

  expect(read).toStrictEqual({
    compiled: null,
    unjudged: [],
  });
});

it.each([
  ['~5.9.3', '~6.0.3'],
  ['~6.0.3', '~5.9.3'],
])('reads a project that depends on %s and on %s for development', async (runtime, development) => {
  const manifest = JSON.stringify({
    dependencies: { typescript: runtime },
    devDependencies: { typescript: development },
  });
  const { compiled } = await compiledReader(root, new Map([['package.json', manifest]]), []);

  expect(compiled).not.toBeNull();
});

it('reads nothing where a catalog holds the TypeScript, whichever is installed', async () => {
  const world = new Map([
    ...worldOf({ typescript: 'catalog:new' }),
    ['pnpm-workspace.yaml', 'catalogs:\n  new:\n    typescript: ~6.0.2\n'],
  ]);

  await filesWritten({ 'node_modules/typescript/package.json': '{ "version": "5.9.3" }' });

  const { compiled } = await compiledReader(root, world, []);

  expect(compiled).toBeNull();
});

it('reads each config and source of the project, and none of a package in it', async () => {
  const tracked = await filesWritten({
    'broken/tsconfig.json': 'broken',
    'e2e/tsconfig.json': '{}',
    'e2e/tsconfig.json.bak': '{}',
    'packages/a/package.json': '{}',
    'packages/a/src/a.ts': 'theirs',
    'plugins/linteljs/hooks/a.ts': 'ours',
    'README.md': 'text',
    'src/a.ts': 'source',
    'src/App.vue': 'component',
    'src/App.vue.bak': 'old',
    'tools/build.mjs': 'script',
    'tsconfig.app.json': '{}',
    'tsconfig.json': '{}',
    'tsconfig.linteljs.json': '{}',
  });
  const { compiled } = await compiledReader(root, ON_FIVE, [
    ...tracked,
    'src/deleted.ts',
    'gone/tsconfig.json',
  ]);
  const configs = [...compiled?.configs.keys() ?? []];
  const sources = Object.fromEntries(compiled?.sources ?? []);

  expect(configs).toStrictEqual([
    'e2e/tsconfig.json',
    'tsconfig.app.json',
    'tsconfig.json',
  ]);

  expect(sources).toStrictEqual({
    'src/a.ts': 'source',
    'src/App.vue': 'component',
    'tools/build.mjs': 'script',
  });
});

it('reads the options a config inherits, from a file and from a package', async () => {
  const tracked = await filesWritten({
    'config/base.json': '{ "extends": "@org/config", "compilerOptions": { "outDir": "../dist", "target": "es2022" } }',
    'node_modules/@org/config/tsconfig.json': '{ "compilerOptions": { "target": "es2020", "types": ["node"] } }',
    'node_modules/other/strict.json': '{ "compilerOptions": { "strict": true } }',
    'tsconfig.json': '{ "extends": ["./config/base", "other/strict"], "compilerOptions": { "noEmit": true } }',
  });
  const { compiled } = await compiledReader(root, ON_FIVE, tracked);
  const found = compiled?.configs.get('tsconfig.json');

  expect(found?.isWhole).toBe(true);

  expect(found?.options).toStrictEqual({
    outDir: 'dist',
    target: 'es2022',
    types: ['node'],
    strict: true,
    noEmit: true,
  });
});

it.each([
  ['a package that is not installed', '{ "extends": "@tsconfig/node20" }'],
  ['a file that is no config', '{ "extends": "./broken.json" }'],
  ['itself', '{ "extends": "./tsconfig.json" }'],
])('knows that it could not read %s', async (_, text) => {
  await filesWritten({
    'broken.json': 'broken',
    'tsconfig.json': text,
  });

  const { compiled } = await compiledReader(root, ON_FIVE, ['tsconfig.json']);
  const found = compiled?.configs.get('tsconfig.json');

  expect(found?.isWhole).toBe(false);
});

it('stops at configs that extend each other, with the options of each', async () => {
  const tracked = await filesWritten({
    'base.json': '{ "extends": "./other.json", "compilerOptions": { "target": "es2022" } }',
    'other.json': '{ "extends": "./tsconfig.json", "compilerOptions": { "strict": true } }',
    'tsconfig.json': '{ "extends": "./base.json", "compilerOptions": { "noEmit": true } }',
  });
  const { compiled } = await compiledReader(root, ON_FIVE, tracked);
  const found = compiled?.configs.get('tsconfig.json');

  expect(found?.isWhole).toBe(false);

  expect(found?.options).toStrictEqual({
    strict: true,
    target: 'es2022',
    noEmit: true,
  });
}, 2000);

it('reads an output folder named from that of the config', async () => {
  const tracked = await filesWritten({
    'e2e/tsconfig.json': '{ "compilerOptions": { "outDir": "${configDir}/dist" } }',
  });
  const { compiled } = await compiledReader(root, ON_FIVE, tracked);
  const found = compiled?.configs.get('e2e/tsconfig.json');

  expect(found?.options).toStrictEqual({ outDir: 'e2e/dist' });
});

it('reads an inherited one named so from that of the config that extends, through each between', async () => {
  const tracked = await filesWritten({
    'config/base.json': '{ "compilerOptions": { "outDir": "${configDir}/dist" } }',
    'config/lib/tsconfig.json': '{ "extends": "../base.json" }',
    'app/tsconfig.json': '{ "extends": "../config/lib/tsconfig.json" }',
  });
  const { compiled } = await compiledReader(root, ON_FIVE, tracked);
  const app = compiled?.configs.get('app/tsconfig.json');
  const lib = compiled?.configs.get('config/lib/tsconfig.json');

  expect(app?.options).toStrictEqual({ outDir: 'app/dist' });
  expect(lib?.options).toStrictEqual({ outDir: 'config/lib/dist' });
});

const INSTALLED = 'node_modules/typescript/package.json';

it.each<[string, string, Record<string, string>, boolean]>([
  [
    'a tag, by the version installed',
    'latest',
    { [INSTALLED]: '{ "version": "5.9.3" }' },
    true,
  ],
  [
    'a range that says 5, whatever is installed',
    '~5.9.3',
    { [INSTALLED]: '{ "version": "6.0.3" }' },
    true,
  ],
  [
    'a tag that installed 6',
    'latest',
    { [INSTALLED]: '{ "version": "6.0.3" }' },
    false,
  ],
  [
    'a tag with nothing installed',
    'latest',
    {},
    false,
  ],
  [
    'a floor alone, by the version installed',
    '>=5.8',
    { [INSTALLED]: '{ "version": "7.1.2" }' },
    false,
  ],
  [
    'a floor alone with nothing installed',
    '>=5.8',
    {},
    true,
  ],
  [
    'an alias, by the version it names',
    'npm:typescript@^5.9.0',
    {},
    true,
  ],
  [
    'a ceiling at 6',
    '<6',
    {},
    true,
  ],
  [
    'a ceiling past 6',
    '<7',
    {},
    false,
  ],
])('reads %s', async (_, range, files, expected) => {
  await filesWritten(files);

  const world = worldOf({ typescript: range });
  const { compiled } = await compiledReader(root, world, []);

  expect(compiled !== null).toBe(expected);
});

it.each<[string, string, Record<string, string>, string[]]>([
  [
    'a tag with nothing installed',
    'latest',
    {},
    ['config/tsconfig.json', 'tsconfig.json'],
  ],
  [
    'any version with nothing installed',
    '*',
    {},
    ['config/tsconfig.json', 'tsconfig.json'],
  ],
  [
    'an alias of a tag with nothing installed',
    'npm:typescript@next',
    {},
    ['config/tsconfig.json', 'tsconfig.json'],
  ],
  [
    'a tag with 6 installed',
    'latest',
    { [INSTALLED]: '{ "version": "6.0.3" }' },
    [],
  ],
  [
    'a tag with 5 installed',
    'latest',
    { [INSTALLED]: '{ "version": "5.9.3" }' },
    [],
  ],
  [
    'a floor of 6 with nothing installed',
    '>=6',
    {},
    [],
  ],
])('names the configs it cannot judge under %s', async (_, range, files, expected) => {
  await filesWritten(files);

  const world = worldOf({ typescript: range });
  const tracked = [
    'config/tsconfig.json',
    'tsconfig.json',
    'tsconfig.linteljs.json',
    'src/index.ts',
  ];
  const { unjudged } = await compiledReader(root, world, tracked);

  expect(unjudged).toStrictEqual(expected);
});

it('reads the TypeScript installed at the root of a workspace, after the one of the package', async () => {
  await filesWritten({ [INSTALLED]: '{ "version": "5.9.3" }' });

  const world = worldOf({ typescript: 'latest' });
  const { compiled: shared } = await compiledReader(join(root, 'packages/core'), world, [], root);

  await filesWritten({ [`packages/core/${INSTALLED}`]: '{ "version": "6.0.3" }' });

  const { compiled: own } = await compiledReader(join(root, 'packages/core'), world, [], root);

  expect(shared).not.toBeNull();
  expect(own).toBeNull();
});

it('reads a project a pin holds on 5, whatever it lists', async () => {
  const world: World = new Map([['package.json', JSON.stringify({
    devDependencies: { typescript: '~6.0.3' },
    overrides: { typescript: '5.9.3' },
  })]]);
  const { compiled } = await compiledReader(root, world, []);

  expect(compiled).not.toBeNull();
});

it.each<[string, World, Record<string, string>, boolean]>([
  [
    'in package.json',
    worldOf({ 'typescript': '5.9.3', '@types/node': '22' }),
    {},
    true,
  ],
  [
    'installed for another',
    ON_FIVE,
    { 'node_modules/@types/estree/index.d.ts': '' },
    true,
  ],
  [
    'nowhere',
    ON_FIVE,
    {},
    false,
  ],
])('finds packages of types %s', async (_, world, files, expected) => {
  await filesWritten(files);

  const { compiled } = await compiledReader(root, world, []);

  expect(compiled?.hasTypes).toBe(expected);
});
