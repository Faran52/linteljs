import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { type Compiled } from '../../../types';

import {
  callersOf,
  isUndeclared,
  sourceRootOf,
} from './importUtils';

const PATH = 'tsconfig.json';

const CONFIGS = new Map<string, Share>([[PATH, { include: ['src'] }]]);

const rootOf = (files: Record<string, string>, options: Share = {}, data: string[] = []): string | undefined => {
  const entries = Object.entries(files);
  const compiled: Compiled = {
    configs: new Map(),
    sources: new Map(entries),
    hasTypes: false,
  };

  return sourceRootOf(PATH, options, {
    compiled,
    configs: CONFIGS,
    tracked: [...Object.keys(files), ...data],
  });
};

describe('sourceRootOf', () => {
  it.each<[string, Record<string, string>, Share, string | undefined]>([
    [
      'the one folder of its source',
      { 'src/lib/a.ts': '', 'src/lib/b/c.ts': '' },
      {},
      'src/lib',
    ],
    [
      'the folder over two beside each other',
      { 'src/a/b.ts': '', 'src/ab/a.ts': '' },
      {},
      'src',
    ],
    [
      'nothing where it compiles nothing',
      {
        'src/a.d.ts': '',
        'src/a.js': '',
        'tests/a.ts': '',
      },
      {},
      undefined,
    ],
    [
      'a script where the config takes them',
      { 'src/a.js': '' },
      { allowJs: true },
      'src',
    ],
    [
      'a script where the config checks them',
      { 'src/a.js': '' },
      { checkJs: true },
      'src',
    ],
    [
      'no script where the config refuses them',
      { 'src/a.js': '' },
      {
        checkJs: true,
        allowJs: false,
      },
      undefined,
    ],
    [
      'what the source imports from outside',
      {
        'src/a.ts': "import { b } from '../shared/b.js';\nimport './gone';",
        'shared/b.ts': "export * from '.';",
        'shared/index.ts': '',
      },
      {},
      '.',
    ],
    [
      'what it imports with no space before the name',
      { 'src/a.ts': "import { b } from'../shared/b.js';", 'shared/b.ts': '' },
      {},
      '.',
    ],
    [
      'a module of scripts where the config takes them',
      { 'src/a.mjs': '' },
      { allowJs: true },
      'src',
    ],
    [
      'no component named for a script',
      { 'src/table.js.vue': '' },
      { allowJs: true },
      undefined,
    ],
    [
      'no component named for a source file',
      { 'src/table.ts.vue': '' },
      {},
      undefined,
    ],
    [
      'no declaration of a stylesheet or of a module',
      { 'src/a.d.css.ts': '', 'src/b.d.mts': '' },
      {},
      undefined,
    ],
    [
      'a component whose name ends in a d',
      { 'src/table.d.tsx': '' },
      {},
      'src',
    ],
  ])('takes %s', (_, files, options, expected) => {
    const root = rootOf(files, options);

    expect(root).toBe(expected);
  });

  it('counts no stylesheet where JSON files are read', () => {
    const files = { 'src/a.ts': "import '../styles/a.css';" };
    const root = rootOf(files, { resolveJsonModule: true }, ['styles/a.css']);

    expect(root).toBe('src');
  });

  it('follows an import of the folder over the source', () => {
    const path = 'app/tsconfig.json';
    const files = new Map([['app/src/a.ts', "export * from '..';"], ['app/index.ts', '']]);
    const root = sourceRootOf(path, {}, {
      compiled: {
        configs: new Map(),
        sources: files,
        hasTypes: false,
      },
      configs: new Map([[path, { include: ['src'] }]]),
      tracked: [...files.keys()],
    });

    expect(root).toBe('app');
  });

  it.each(['..', '../'])('follows an import of the root, written %s', (name) => {
    const root = rootOf({ 'src/a.ts': `export * from '${name}';`, 'index.ts': '' });

    expect(root).toBe('.');
  });

  it.each([[true, '.'], [false, 'src']])('counts an imported JSON file where it is read: %s', (isRead, expected) => {
    const files = { 'src/a.ts': "import manifest from '../package.json';\nimport './gone';" };
    const root = rootOf(files, { resolveJsonModule: isRead }, ['package.json']);

    expect(root).toBe(expected);
  });
});

describe('isUndeclared', () => {
  it.each<[string, Record<string, string>, Share, boolean]>([
    [
      'a stylesheet',
      { 'src/a.ts': "import './a.css';" },
      {},
      true,
    ],
    [
      'the stylesheet of a package',
      { 'src/a.ts': "import 'normalize.css';" },
      {},
      true,
    ],
    [
      'a module that is not there',
      { 'src/a.ts': "import './gone';" },
      {},
      true,
    ],
    [
      'a module',
      { 'src/a.ts': "import './b';", 'src/b.ts': '' },
      {},
      false,
    ],
    [
      'the folder of a file at the root',
      { 'main.ts': "import '.';", 'index.ts': '' },
      {},
      false,
    ],
    [
      'a package',
      { 'src/a.ts': "import 'dotenv/config';\nimport { b } from './b.css';" },
      {},
      false,
    ],
    [
      'a stylesheet the types of Vite declare',
      { 'src/a.ts': "import './a.css';" },
      { types: ['vite/client'] },
      false,
    ],
    [
      'a stylesheet a file declares by the types of Vite',
      {
        'src/a.ts': "import './a.css';",
        'src/vite-env.d.ts': '/// <reference types="vite/client" />',
      },
      {},
      false,
    ],
    [
      'a stylesheet the project declares',
      {
        'src/a.ts': "import './a.css';",
        'src/css.d.ts': "declare module '*.css';",
      },
      {},
      false,
    ],
    [
      'an indented import',
      { 'src/a.ts': "  import './a.css';" },
      {},
      true,
    ],
    [
      'an import with no space before the name',
      { 'src/a.ts': "import'./a.css';" },
      {},
      true,
    ],
    [
      'an import in a comment',
      { 'src/a.ts': "// import './a.css';" },
      {},
      false,
    ],
    [
      'a script of a package',
      { 'src/a.ts': "import 'zone.js/plugins/task.js';\nimport 'polyfill/auto.mjs';" },
      {},
      false,
    ],
    [
      'a package with a dot in its name',
      { 'src/a.ts': "import 'chart.extra/register';" },
      {},
      false,
    ],
    [
      'data whose ending starts as that of a module does',
      { 'src/a.ts': "import 'names/all.json5';" },
      {},
      true,
    ],
    [
      'a module of scripts written in TypeScript',
      { 'src/a.ts': "import './b.mjs';", 'src/b.mts': '' },
      {},
      false,
    ],
    [
      'a module named for a script',
      { 'src/a.ts': "import './chart.js';", 'src/chart.js.ts': '' },
      {},
      false,
    ],
    [
      'a folder named for a script, beside one that is not',
      { 'src/a.ts': "import './chart.js/setup';", 'src/chart/setup.ts': '' },
      {},
      true,
    ],
    [
      'a file that only starts as a stylesheet, with the types of Vite',
      { 'src/a.ts': "import './a.css.txt';" },
      { types: ['vite/client'] },
      true,
    ],
    [
      'stylesheets declared with more than one space',
      {
        'src/a.ts': "import './a.css';\nimport './a.glsl';",
        'src/glsl.d.ts': "declare  module  '*.glsl';",
        'src/vite-env.d.ts': '/// <reference  types="vite/client" />',
      },
      {},
      false,
    ],
    [
      'a file whose declaration this config leaves out',
      {
        'src/a.ts': "import './a.glsl';",
        'src/vite-env.d.ts': '/// <reference types="vite/client" />',
        'types/glsl.d.ts': "declare module '*.glsl';",
      },
      {},
      true,
    ],
  ])('looks at %s', (_, files, options, expected) => {
    const sources = new Map(Object.entries(files));
    const isFound = isUndeclared(CONFIGS, PATH, options, sources);

    expect(isFound).toBe(expected);
  });
});

it.each([
  'b.ts',
  'b.tsx',
  'b.mts',
  'b.cts',
  'b.d.ts',
  'b.js',
  'b.jsx',
  'b.mjs',
  'b.cjs',
  'b/index.ts',
])('finds %s where an import leaves out its ending', (file) => {
  const sources = new Map([['src/a.ts', "import './b';"], [`src/${file}`, '']]);
  const isMissing = isUndeclared(CONFIGS, PATH, {}, sources);

  expect(isMissing).toBe(false);
});

it('names the files that call a whole package', () => {
  const sources = new Map([
    ['src/called.ts', "import * as express from 'express';\nconst app = express();"],
    ['src/spaced.ts', "import  *  as  express  from  'express';\nconst app = express();"],
    ['src/tight.ts', "import*as express from'express';\nconst app = express();"],
    ['src/short.ts', "import * as q from 'q';\nconst promise = q(1);"],
    ['src/member.ts', "import * as path from 'path';\npath.join('a');\nconst x = { y: z.path() };"],
    ['src/own.ts', "import * as own from './own';\nown();"],
  ]);
  const callers = callersOf(sources);

  expect(callers).toStrictEqual([
    'src/called.ts',
    'src/spaced.ts',
    'src/tight.ts',
    'src/short.ts',
  ]);
});
