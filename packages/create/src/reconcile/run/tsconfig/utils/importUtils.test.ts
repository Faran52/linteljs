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
  ])('takes %s', (_, files, options, expected) => {
    const root = rootOf(files, options);

    expect(root).toBe(expected);
  });

  it.each([[true, '.'], [false, 'src']])('counts an imported JSON file where it is read: %s', (isRead, expected) => {
    const files = { 'src/a.ts': "import manifest from '../package.json';" };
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

it('names the files that call a whole package', () => {
  const sources = new Map([
    ['src/called.ts', "import * as express from 'express';\nconst app = express();"],
    ['src/member.ts', "import * as path from 'path';\npath.join('a');\nconst x = { y: z.path() };"],
    ['src/own.ts', "import * as own from './own';\nown();"],
  ]);
  const callers = callersOf(sources);

  expect(callers).toStrictEqual(['src/called.ts']);
});
