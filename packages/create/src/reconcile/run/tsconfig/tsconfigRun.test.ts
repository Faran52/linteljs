import { join } from 'node:path';

import { byName } from '@mocks/byName';
import { difference, uniq } from 'es-toolkit';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
  type Share,
  shareOf,
} from '@assemble/utils/shareUtils';
import {
  filesUnder,
  readIfPresent,
  TEMPLATES_ROOT,
} from '@disk';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { type Tsconfigs, type World } from '../../types';

import { STRICTNESS } from './constants';
import { tsconfigRun } from './tsconfigRun';

const OURS: Share = {
  compilerOptions: {
    strict: true,
    noEmit: true,
    allowImportingTsExtensions: true,
    paths: {
      '@lib/*': ['./src/lib/*'],
      '@ui/*': ['./src/ui/*'],
    },
  },
  include: ['**/*.ts'],
};

const writeOf = (path: string, content: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source: 'shells/vite-react/base',
  };

  return write;
};

const TREE: Tree = {
  writes: [
    writeOf('eslint.config.ts', 'ours\n'),
    writeOf('scripts/check.ts', 'ours\n'),
    writeOf('scripts/check.js', 'ours\n'),
    writeOf('vitest.config.ts', 'ours\n'),
    writeOf('next.config.ts', 'ours\n'),
    writeOf('README.md', 'tsc --noEmit\n'),
    writeOf('package.json', '{ "scripts": { "typecheck": "vue-tsc --noEmit" } }\n'),
    writeOf('tsconfig.json', `${JSON.stringify(OURS, null, 2)}\n`),
  ],
  projects: [],
};

const tsconfigsOf = (texts: Record<string, string>, folders: string[] = []): Tsconfigs => {
  const entries = Object.entries(texts);
  const tsconfigs: Tsconfigs = {
    texts: new Map(entries),
    folders: new Set(folders),
  };

  return tsconfigs;
};

const ranOn = (texts: Record<string, string>, world: World = new Map(), folders: string[] = []) => {
  const outline = tsconfigRun(TREE, world, tsconfigsOf(texts, folders));
  const contents = outline.tree.writes
    .map(({ path, content }) => {
      const entry: [string, string] = [path, textOf(content)];

      return entry;
    });
  const run = {
    ...outline,
    contents: Object.fromEntries(contents),
  };

  return run;
};

const configIn = (contents: Record<string, string>, path: string): Share => {
  const text = contents[path] ?? null;

  return parsedAs(text, isShare) ?? {};
};

const LIBRARY = `{
  // published
  "compilerOptions": { "outDir": "dist" },
  "include": ["src"],
}
`;

it('leaves a Tree with no tsconfig.json as it is', () => {
  const tree = {
    ...TREE,
    writes: [],
  };
  const outline = tsconfigRun(tree, new Map(), tsconfigsOf({}));

  expect(outline.tree).toBe(tree);
});

describe('a project with no config to keep', () => {
  it.each<[string, Record<string, string>, string[], string[]]>([
    [
      'the aliases of its own folders',
      {},
      ['src/lib'],
      ['@lib/*'],
    ],
    [
      'no aliases where it has none of the folders',
      {},
      [],
      [],
    ],
    [
      'ours over one no tool can read',
      { 'tsconfig.json': 'broken' },
      [],
      [],
    ],
  ])('takes %s', (_, texts, folders, expected) => {
    const { contents, notices } = ranOn(texts, new Map(), folders);
    const { compilerOptions, include } = configIn(contents, 'tsconfig.json');
    const options = isShare(compilerOptions) ? compilerOptions : {};
    const paths = shareOf(options, 'paths');
    const aliases = Object.keys(paths);
    const hasPaths = Object.hasOwn(options, 'paths');

    expect(aliases).toStrictEqual(expected);
    expect(hasPaths).toBe(expected.length > 0);
    expect(include).toStrictEqual(['**/*.ts']);
    expect(contents).not.toHaveProperty(['tsconfig.linteljs.json']);
    expect(notices.size).toBe(0);
  });
});

const STARTED: World = new Map([['vitest.config.ts', 'ours\n']]);

const OWN_RUNNER: World = new Map([['vitest.config.ts', 'mine\n']]);

describe('a library that emits', () => {
  it('keeps its output, and holds our own files in a config beside it', () => {
    const {
      contents,
      notices,
      tree,
    } = ranOn({ 'tsconfig.json': LIBRARY });
    const paths = tree.writes
      .map(({ path }) => {
        return path;
      });
    const config = configIn(contents, 'tsconfig.json');
    const { include } = configIn(contents, 'tsconfig.linteljs.json');

    expect(config).toStrictEqual({
      compilerOptions: {
        outDir: 'dist',
        strict: true,
      },
      include: ['src'],
      references: [{ path: './tsconfig.linteljs.json' }],
    });

    expect(include).toStrictEqual([
      '*.config.ts',
      '*.config.mts',
      'scripts/check.ts',
    ]);

    expect(paths).toStrictEqual(uniq(paths));
    expect(contents['package.json']).toContain('"vue-tsc --noEmit"');

    expect([...notices]).toStrictEqual([[
      'tsconfig.json',
      'tsconfig.json keeps your build settings, and gains strict; references tsconfig.linteljs.json, where ESLint '
      + 'finds linteljs\'s own files. Its comments are in the .bak alone.',
    ]]);
  });

  it('changes nothing on a second run', () => {
    const { contents: first } = ranOn({ 'tsconfig.json': '{}' });
    const { 'tsconfig.json': root = '', 'tsconfig.linteljs.json': tooling = '' } = first;
    const texts = {
      'tsconfig.json': root,
      'tsconfig.linteljs.json': tooling,
    };
    const {
      contents,
      notices,
      found,
    } = ranOn(texts, STARTED);
    const read = Object.fromEntries(found);

    expect(contents).toMatchObject(texts);
    expect(read).toStrictEqual(texts);
    expect(notices.size).toBe(0);
  });

  it.each([
    [
      'one it leaves out itself',
      { exclude: ['vitest.config.ts'] },
      OWN_RUNNER,
      ['vitest.config.ts'],
    ],
    [
      'one that reads as ours, and that it holds',
      {},
      STARTED,
      ['node_modules'],
    ],
  ])('keeps %s the project\'s own', (_, config, world, excluded) => {
    const { contents } = ranOn({ 'tsconfig.json': JSON.stringify(config) }, world);
    const { exclude } = configIn(contents, 'tsconfig.json');
    const { include } = configIn(contents, 'tsconfig.linteljs.json');

    expect(exclude).toStrictEqual([
      ...excluded,
      'eslint.config.ts',
      'scripts/check.ts',
      'plugins/linteljs',
    ]);

    expect(include).toStrictEqual(['eslint.config.ts', 'scripts/check.ts']);
  });

  it.each([
    [
      { compilerOptions: { strict: true } },
      'references tsconfig.linteljs.json, where ESLint finds linteljs\'s own files',
    ],
    [{ references: [{ path: './tsconfig.linteljs.json' }] }, 'gains strict'],
  ])('says of %j only what it gains', (config, gained) => {
    const text = JSON.stringify({
      ...config,
      include: ['src'],
    });
    const { notices } = ranOn({ 'tsconfig.json': text });
    const notice = notices.get('tsconfig.json');

    expect(notice).toBe(`tsconfig.json keeps your build settings, and ${gained}.`);
  });

  it('needs the second config where the first may import a .ts and holds none of ours', () => {
    const text = JSON.stringify({
      compilerOptions: { allowImportingTsExtensions: true },
      include: ['src'],
    });
    const { contents } = ranOn({ 'tsconfig.json': text });

    expect(contents).toHaveProperty(['tsconfig.linteljs.json']);
  });

  it('takes our files out of a config that holds everything, less a build config of its own', () => {
    const { contents, notices } = ranOn({ 'tsconfig.json': '{}' }, OWN_RUNNER);
    const { exclude } = configIn(contents, 'tsconfig.json');
    const { include } = configIn(contents, 'tsconfig.linteljs.json');
    const notice = notices.get('tsconfig.json');

    expect(exclude).toStrictEqual([
      'node_modules',
      'eslint.config.ts',
      'scripts/check.ts',
      'plugins/linteljs',
    ]);

    expect(include).toStrictEqual(['eslint.config.ts', 'scripts/check.ts']);
    expect(notice).toContain('leaves out linteljs\'s own files');
  });
});

it.each(['allowImportingTsExtensions', 'rewriteRelativeImportExtensions'])(
  'needs no second config where the first holds our files under %s',
  (option) => {
    const text = JSON.stringify({ compilerOptions: { [option]: true } });
    const { contents } = ranOn({ 'tsconfig.json': text });
    const config = configIn(contents, 'tsconfig.json');

    expect(contents).not.toHaveProperty(['tsconfig.linteljs.json']);

    expect(config).toStrictEqual({
      compilerOptions: {
        [option]: true,
        strict: true,
      },
      exclude: ['node_modules', 'plugins/linteljs'],
    });
  },
);

describe('a config that only references others', () => {
  it('hands our checks to those, and typechecks through them', () => {
    const { contents, notices } = ranOn({
      'broken.json': '{',
      'src/tsconfig.json': '{}',
      'tsconfig.app.json': '{ "include": ["src"] }',
      'tsconfig.json': JSON.stringify({
        files: [],
        references: [
          { path: './tsconfig.app.json' },
          { path: './tsconfig.node.json' },
          { path: './src' },
          { path: './broken.json' },
          { path: './.nuxt/tsconfig.json' },
        ],
      }),
      'tsconfig.node.json': '{ "compilerOptions": { "strict": true }, "include": ["vite.config.ts"] }',
    });
    const root = configIn(contents, 'tsconfig.json');
    const app = configIn(contents, 'tsconfig.app.json');
    const { include } = configIn(contents, 'tsconfig.linteljs.json');
    const changed = [...notices.keys()];

    expect(root).not.toHaveProperty('compilerOptions');

    expect(app).toStrictEqual({
      include: ['src'],
      compilerOptions: { strict: true },
    });

    expect(contents).not.toHaveProperty(['src/tsconfig.json']);
    expect(contents).not.toHaveProperty(['broken.json']);
    expect(changed).toStrictEqual(['tsconfig.app.json', 'tsconfig.json']);
    expect(contents['package.json']).toContain('"vue-tsc -b --noEmit"');
    expect(contents['README.md']).toBe('tsc --noEmit\n');

    expect(include).toStrictEqual([
      '*.config.ts',
      '*.config.mts',
      'scripts/check.ts',
    ]);
  });

  it('changes nothing on a second run', () => {
    const { contents: first } = ranOn({
      'tsconfig.app.json': '{ "include": ["src"] }',
      'tsconfig.json': '{ "files": [], "references": [{ "path": "./tsconfig.app.json" }] }',
    });
    const configs = Object.entries(first)
      .filter(([path]) => {
        return path.startsWith('tsconfig.');
      });
    const texts = Object.fromEntries(configs);
    const { contents, notices } = ranOn(texts, STARTED);

    expect(configs).toHaveLength(3);
    expect(contents).toMatchObject(texts);
    expect(notices.size).toBe(0);
  });

  it('puts them on the root where the others extend it', () => {
    const app = '{ "extends": "./tsconfig.json", "include": ["src"] }';
    const { contents, notices } = ranOn({
      'tsconfig.app.json': app,
      'tsconfig.json': '{ "files": [], "references": [{ "path": "./tsconfig.app.json" }] }',
    });
    const { compilerOptions } = configIn(contents, 'tsconfig.json');
    const changed = [...notices.keys()];

    expect(compilerOptions).toStrictEqual({ strict: true });
    expect(contents['tsconfig.app.json']).toBe(app);
    expect(changed).toStrictEqual(['tsconfig.json']);
  });
});

// A new option of ours is a check in STRICTNESS or listed here, so none reaches a project's build unseen.
const BUILD_OPTIONS = [
  'allowImportingTsExtensions',
  'allowJs',
  'checkJs',
  'esModuleInterop',
  'importHelpers',
  'incremental',
  'isolatedModules',
  'jsx',
  'jsxImportSource',
  'lib',
  'module',
  'moduleDetection',
  'moduleResolution',
  'noEmit',
  'paths',
  'plugins',
  'resolveJsonModule',
  'rewriteRelativeImportExtensions',
  'rootDir',
  'rootDirs',
  'skipLibCheck',
  'target',
  'types',
  'useDefineForClassFields',
  'verbatimModuleSyntax',
];

it('knows every option a shell sets for a check or a build setting', async () => {
  const files = await filesUnder(TEMPLATES_ROOT);
  const reads = files
    .filter((path) => {
      return path.endsWith('share.json');
    })
    .map(async (path) => {
      const text = await readIfPresent(join(TEMPLATES_ROOT, path));
      const share = parsedAs(text, isShare) ?? {};
      const options = shareOf(shareOf(share, 'tsconfig'), 'compilerOptions');

      return Object.keys(options);
    });
  const read = await Promise.all(reads);
  const names = uniq(read.flat());
  const kept = difference(names, [...STRICTNESS])
    .toSorted(byName);

  expect(kept).toStrictEqual(BUILD_OPTIONS);
});
