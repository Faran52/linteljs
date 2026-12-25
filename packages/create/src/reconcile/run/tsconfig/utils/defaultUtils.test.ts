import { expect, it } from 'vitest';

import { type Share, shareOf } from '@assemble/utils/shareUtils';

import { type CompiledConfig } from '../../../types';

import { type DefaultsInput, defaultsOf } from './defaultUtils';

interface Given {
  readonly configs: Record<string, Share>;
  // With what each inherits, where that is more than its own.
  readonly options?: Record<string, Share>;
  readonly unread?: readonly string[];
  readonly sources?: Record<string, string>;
  readonly hasTypes?: boolean;
  readonly manifest?: Share;
  readonly strict?: readonly string[];
}

const ROOT = 'tsconfig.json';

const SET: Share = {
  module: 'esnext',
  target: 'es2022',
  strict: true,
};

const SOURCES = {
  'src/a.ts': '',
  'tests/a.ts': '',
};

const keptIn = ({
  configs,
  options = {},
  unread = [],
  sources = SOURCES,
  hasTypes = false,
  manifest = {},
  strict = [],
}: Given): Record<string, Share> => {
  const entries = Object.entries(configs);
  const found = entries
    .map(([path, config]) => {
      const own = shareOf(config, 'compilerOptions');
      const compiled: CompiledConfig = {
        text: '',
        config,
        options: options[path] ?? own,
        isWhole: !unread.includes(path),
      };
      const entry: [string, CompiledConfig] = [path, compiled];

      return entry;
    });
  const texts = Object.entries(sources);
  const input: DefaultsInput = {
    compiled: {
      configs: new Map(found),
      sources: new Map(texts),
      hasTypes,
    },
    configs: new Map(entries),
    world: new Map([['package.json', JSON.stringify(manifest)]]),
    tracked: Object.keys(sources),
    strict: new Set(strict),
  };
  const { kept } = defaultsOf(input);

  return Object.fromEntries(kept);
};

it.each<[string, Share, Share]>([
  [
    'what it took with nothing set',
    {},
    {
      target: 'es2015',
      module: 'commonjs',
      strict: false,
    },
  ],
  [
    'the target of Node.js 16',
    { module: 'Node16', strict: true },
    { target: 'es2022' },
  ],
  [
    'the target of Node.js 18',
    { module: 'node18', strict: true },
    { target: 'es2022' },
  ],
  [
    'the target of Node.js 20',
    { module: 'node20', strict: true },
    { target: 'es2023' },
  ],
  [
    'the target of the newest Node.js',
    { module: 'nodenext', strict: true },
    { target: 'esnext' },
  ],
  [
    'the types of a folder of its own',
    { ...SET, typeRoots: ['types'] },
    { types: ['*'] },
  ],
])('keeps %s', (_, compilerOptions, expected) => {
  const { [ROOT]: kept } = keptIn({ configs: { [ROOT]: { compilerOptions } } });

  expect(kept).toStrictEqual(expected);
});

it('leaves the module to a target the project sets', () => {
  const { [ROOT]: kept } = keptIn({ configs: { [ROOT]: { compilerOptions: { target: 'es2022' } } } });

  expect(kept).toStrictEqual({ strict: false });
});

it('changes nothing where the project sets each', () => {
  const kept = keptIn({ configs: { [ROOT]: { compilerOptions: SET } } });

  expect(kept).toStrictEqual({});
});

it('keeps what the packages and the source show', () => {
  const kept = keptIn({
    configs: { [ROOT]: { compilerOptions: SET } },
    sources: { 'src/a.ts': "import './a.css';" },
    hasTypes: true,
    manifest: { devDependencies: { '@typescript/lib-dom': 'npm:@types/web' } },
  });

  expect(kept).toStrictEqual({
    [ROOT]: {
      types: ['*'],
      noUncheckedSideEffectImports: false,
      libReplacement: true,
    },
  });
});

it.each<[string, Share, string, Share]>([
  [
    'keeps the interop off for a call of a whole package',
    SET,
    "import * as express from 'express';\nexpress();",
    { [ROOT]: { esModuleInterop: false } },
  ],
  [
    'leaves it on where the module turned it on',
    {
      ...SET,
      module: 'nodenext',
    },
    "import * as express from 'express';\nexpress();",
    {},
  ],
  [
    'leaves it to 6 where nothing calls one',
    SET,
    "import * as path from 'path';\npath.join('a');",
    {},
  ],
  [
    'leaves it as the project set it',
    { ...SET, esModuleInterop: true },
    "import * as express from 'express';\nexpress();",
    {},
  ],
])('%s', (_, compilerOptions, source, expected) => {
  const kept = keptIn({
    configs: { [ROOT]: { compilerOptions } },
    sources: { 'src/a.ts': source },
  });

  expect(kept).toStrictEqual(expected);
});

it('writes the config whole, with what it had', () => {
  const config: Share = {
    compilerOptions: SET,
    include: ['src'],
  };
  const { configs } = defaultsOf({
    compiled: {
      configs: new Map([[ROOT, {
        text: '',
        config,
        options: SET,
        isWhole: true,
      }]]),
      sources: new Map(),
      hasTypes: true,
    },
    configs: new Map([[ROOT, config], ['base.json', {}]]),
    world: new Map(),
    tracked: [],
    strict: new Set(),
  });

  const written = Object.fromEntries(configs);

  expect(written).toStrictEqual({
    [ROOT]: {
      compilerOptions: {
        ...SET,
        types: ['*'],
      },
      include: ['src'],
    },
    'base.json': {},
  });
});

it.each<[string, Share, Share, Share | undefined]>([
  [
    'its output',
    { outDir: 'dist' },
    {},
    { rootDir: './src' },
  ],
  [
    'its declarations',
    {
      declaration: true,
      declarationDir: 'types',
    },
    {},
    { rootDir: './src' },
  ],
  [
    'its output, and the record beside it',
    {
      outDir: 'dist',
      incremental: true,
    },
    {},
    {
      rootDir: './src',
      tsBuildInfoFile: './dist/tsconfig.tsbuildinfo',
    },
  ],
  [
    'its output, and the record of a build of several',
    { outDir: 'dist' },
    { scripts: { build: 'tsc -b' } },
    {
      rootDir: './src',
      tsBuildInfoFile: './dist/tsconfig.tsbuildinfo',
    },
  ],
  [
    'its output, and a record it places itself',
    {
      outDir: 'dist',
      incremental: true,
      tsBuildInfoFile: 'record',
    },
    {},
    { rootDir: './src' },
  ],
  [
    'nothing it does not write',
    { outDir: 'dist', noEmit: true },
    {},
    undefined,
  ],
  [
    'nothing of a composite one',
    { outDir: 'dist', composite: true },
    {},
    undefined,
  ],
  [
    'nothing with no folder for it',
    { declarationDir: 'types' },
    {},
    undefined,
  ],
  [
    'a root of its own',
    { outDir: 'dist', rootDir: '.' },
    {},
    undefined,
  ],
])('keeps the layout of %s', (_, layout, manifest, expected) => {
  const { [ROOT]: kept } = keptIn({
    configs: {
      [ROOT]: {
        compilerOptions: {
          ...SET,
          ...layout,
        },
        include: ['src'],
      },
    },
    manifest,
  });

  expect(kept).toStrictEqual(expected);
});

it('gives a config that extends another only what differs', () => {
  const options: Share = {
    ...SET,
    outDir: 'dist',
  };
  const kept = keptIn({
    configs: {
      'e2e/tsconfig.json': {
        extends: '../tsconfig.json',
        include: ['.'],
      },
      [ROOT]: {
        compilerOptions: options,
        include: ['src'],
      },
      'tsconfig.build.json': {
        extends: './tsconfig.json',
      },
      'tsconfig.test.json': {
        extends: './tsconfig.json',
        include: ['src', 'tests'],
      },
    },
    options: {
      'e2e/tsconfig.json': options,
      'tsconfig.build.json': options,
      'tsconfig.test.json': options,
    },
    hasTypes: true,
    sources: {
      ...SOURCES,
      'e2e/a.ts': '',
    },
  });

  expect(kept).toStrictEqual({
    [ROOT]: {
      types: ['*'],
      rootDir: './src',
    },
    'e2e/tsconfig.json': { rootDir: './' },
    'tsconfig.test.json': { rootDir: './' },
  });
});

it('leaves `strict` where ours is written, there or in what a config extends', () => {
  const options = {
    module: 'esnext',
    target: 'es2022',
  };
  const kept = keptIn({
    configs: {
      [ROOT]: { compilerOptions: options },
      'tsconfig.build.json': { extends: './tsconfig.json' },
      'tsconfig.server.json': { compilerOptions: options },
    },
    options: { 'tsconfig.build.json': options },
    strict: [ROOT],
  });

  expect(kept).toStrictEqual({ 'tsconfig.server.json': { strict: false } });
});

it('says that a config which takes our strictness has it', () => {
  const { taken } = defaultsOf({
    compiled: {
      configs: new Map([[ROOT, {
        text: '',
        config: {},
        options: { module: 'esnext', target: 'es2022' },
        isWhole: true,
      }]]),
      sources: new Map(),
      hasTypes: false,
    },
    configs: new Map([[ROOT, {}]]),
    world: new Map(),
    tracked: [],
    strict: new Set([ROOT]),
  });
  const options = taken.get(ROOT);

  expect(options).toStrictEqual({ strict: true });
});

it('gives nothing to a config that compiles nothing, or that it cannot tell of', () => {
  const app: Share = { extends: './tsconfig.base.json' };
  const kept = keptIn({
    configs: {
      [ROOT]: {
        files: [],
        include: [],
        references: [{ path: './tsconfig.app.json' }],
      },
      'tsconfig.app.json': app,
      'tsconfig.base.json': { compilerOptions: SET },
      'tsconfig.node.json': { extends: '@tsconfig/node20' },
    },
    options: { 'tsconfig.app.json': SET },
    unread: ['tsconfig.node.json'],
    hasTypes: true,
  });

  expect(kept).toStrictEqual({ 'tsconfig.app.json': { types: ['*'] } });
});

it.each<[string, Share, Share]>([
  [
    'a script',
    { scripts: { build: 'tsc -p tsconfig.base.json' } },
    {},
  ],
  [
    'a reference',
    {},
    { references: [{ path: './tsconfig.base.json' }] },
  ],
])('gives a base what it took where %s reads it', (_, manifest, references) => {
  const kept = keptIn({
    configs: {
      [ROOT]: {
        extends: './tsconfig.base.json',
        ...references,
      },
      'tsconfig.base.json': { compilerOptions: SET },
    },
    options: { [ROOT]: SET },
    manifest,
    hasTypes: true,
  });

  expect(kept).toStrictEqual({ 'tsconfig.base.json': { types: ['*'] } });
});

it('keeps a library that a package of the app replaces', () => {
  const { [ROOT]: kept } = keptIn({
    configs: { [ROOT]: { compilerOptions: SET } },
    manifest: { dependencies: { '@typescript/lib-dom': 'npm:@types/web' } },
  });

  expect(kept).toStrictEqual({ libReplacement: true });
});

it.each<[string, Record<string, string>]>([
  ['its source starts beside it', { 'a.ts': '', 'src/b.ts': '' }],
  ['it compiles nothing', { 'a.js': '' }],
])('sets no folder and no record where %s', (_, sources) => {
  const kept = keptIn({
    configs: {
      [ROOT]: {
        compilerOptions: {
          ...SET,
          outDir: 'dist',
          incremental: true,
        },
      },
    },
    sources,
  });

  expect(kept).toStrictEqual({});
});

it('reads past a base that is not there, and configs that extend each other', () => {
  const compilerOptions: Share = {
    module: 'esnext',
    target: 'es2022',
  };
  const kept = keptIn({
    configs: {
      [ROOT]: {
        extends: ['./gone.json', './tsconfig.app.json'],
        compilerOptions,
      },
      'tsconfig.app.json': {
        extends: './tsconfig.json',
        compilerOptions,
      },
    },
  });

  expect(kept).toStrictEqual({ [ROOT]: { strict: false } });
});
