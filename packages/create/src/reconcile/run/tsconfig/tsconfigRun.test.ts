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
import {
  type Compiled,
  type CompiledConfig,
  type Tsconfigs,
  type World,
} from '../../types';

import { STRICTNESS } from './constants';
import { movedConfigsOf, tsconfigRun } from './tsconfigRun';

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
    writeOf('scripts/check.ts.md', 'ours\n'),
    writeOf('e2e/scripts/seed.ts', 'ours\n'),
    writeOf('vitest.config.ts', 'ours\n'),
    writeOf('next.config.ts', 'ours\n'),
    writeOf('README.md', 'tsc --noEmit\n'),
    writeOf('package.json', '{ "scripts": { "check": "a", "typecheck": "vue-tsc --noEmit" } }\n'),
    writeOf('tsconfig.json', `${JSON.stringify(OURS, null, 2)}\n`),
  ],
  projects: [],
};

const tsconfigsOf = (
  texts: Record<string, string>,
  folders: string[] = [],
  listed: Tsconfigs['listed'] = [],
  build: Tsconfigs['build'] = null,
): Tsconfigs => {
  const entries = Object.entries(texts);
  const tsconfigs: Tsconfigs = {
    texts: new Map(entries),
    folders: new Set(folders),
    listed,
    build,
  };

  return tsconfigs;
};

const ranOn = (
  texts: Record<string, string>,
  world: World = new Map(),
  folders: string[] = [],
  tracked: string[] = [],
  listed: Tsconfigs['listed'] = [],
  build: Tsconfigs['build'] = null,
  compiled: Compiled | null = null,
) => {
  const outline = tsconfigRun(TREE, world, tsconfigsOf(texts, folders, listed, build), tracked, compiled);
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
  const outline = tsconfigRun(tree, new Map(), tsconfigsOf({}), []);

  expect(outline).toStrictEqual({
    tree,
    found: new Map(),
    uncovered: [],
    notices: new Map(),
    builds: {},
    calling: [],
    refused: [],
  });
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
    const {
      contents,
      notices,
      refused,
      uncovered,
    } = ranOn(texts, new Map(), folders);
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
    expect(refused).toStrictEqual([]);
    expect(uncovered).toStrictEqual([]);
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
    const adapted = tree.writes
      .filter(({ source }) => {
        return source === 'reconcile/run/tsconfig';
      })
      .map(({ path }) => {
        return path;
      });
    const config = configIn(contents, 'tsconfig.json');
    const { include } = configIn(contents, 'tsconfig.linteljs.json');

    expect(adapted).toStrictEqual(['tsconfig.json', 'tsconfig.linteljs.json']);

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

    expect(paths).toStrictEqual([
      'eslint.config.ts',
      'scripts/check.ts',
      'scripts/check.js',
      'scripts/check.ts.md',
      'e2e/scripts/seed.ts',
      'vitest.config.ts',
      'next.config.ts',
      'README.md',
      'package.json',
      'tsconfig.json',
      'tsconfig.linteljs.json',
    ]);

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
      ['vitest.config.ts'],
    ],
    [
      'one that reads as ours, and that it holds',
      {},
      STARTED,
      ['node_modules'],
      [],
    ],
  ])('keeps %s the project\'s own', (_, config, world, excluded, covered) => {
    const { contents } = ranOn({ 'tsconfig.json': JSON.stringify(config) }, world);
    const { exclude } = configIn(contents, 'tsconfig.json');
    const { include } = configIn(contents, 'tsconfig.linteljs.json');

    expect(exclude).toStrictEqual([
      ...excluded,
      'eslint.config.ts',
      'scripts/check.ts',
      'plugins/linteljs',
    ]);

    expect(include).toStrictEqual([
      'eslint.config.ts',
      'scripts/check.ts',
      ...covered,
    ]);
  });

  it('holds a build config of ours, the first time and once the project leaves it out', () => {
    const { contents: first } = ranOn({ 'tsconfig.json': '{}' });
    const { contents: later } = ranOn({ 'tsconfig.json': '{ "exclude": ["vitest.config.ts"] }' }, STARTED);
    const { contents: own } = ranOn({ 'tsconfig.json': '{ "exclude": ["vitest.config.ts"] }' }, OWN_RUNNER);
    const { exclude } = configIn(first, 'tsconfig.json');
    const added = configIn(first, 'tsconfig.linteljs.json');
    const kept = configIn(later, 'tsconfig.linteljs.json');
    const covering = configIn(own, 'tsconfig.linteljs.json');
    const ours = [
      'eslint.config.ts',
      'scripts/check.ts',
      'vitest.config.ts',
    ];

    expect(exclude).toStrictEqual([
      'node_modules',
      ...ours,
      'plugins/linteljs',
    ]);

    expect(added['include']).toStrictEqual(ours);
    expect(added).not.toHaveProperty('extends');
    expect(kept['include']).toStrictEqual(ours);
    expect(kept).not.toHaveProperty('extends');
    expect(covering['extends']).toBe('./tsconfig.json');
  });

  it('needs the second config where the first holds only some of our files', () => {
    const text = JSON.stringify({
      compilerOptions: { allowImportingTsExtensions: true },
      include: ['scripts'],
    });
    const { contents } = ranOn({ 'tsconfig.json': text });

    expect(contents).toHaveProperty(['tsconfig.linteljs.json']);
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

  it('hands them to a folder named without a leading dot', () => {
    const { contents, notices } = ranOn({
      'lib/tsconfig.json': '{ "include": ["src"] }',
      'tsconfig.json': '{ "files": [], "references": [{ "path": "lib" }] }',
    });
    const lib = configIn(contents, 'lib/tsconfig.json');
    const changed = [...notices.keys()];

    expect(lib).toStrictEqual({
      include: ['src'],
      compilerOptions: { strict: true },
    });

    expect(changed).toStrictEqual(['lib/tsconfig.json', 'tsconfig.json']);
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

describe('TypeScript no config of the project takes in', () => {
  const TRACKED = ['src/index.ts', 'tests/a.ts'];

  const LISTED = ['src/index.ts'];

  const SOLUTION = JSON.stringify({
    files: [],
    references: [{ path: './tsconfig.node.json' }, { path: './tsconfig.app.json' }],
  });

  const LIBRARY_ALONE = { 'tsconfig.json': '{ "compilerOptions": { "outDir": "dist" }, "include": ["src"] }' };

  const scriptsOf = (scripts: Record<string, string>): World => {
    const text = JSON.stringify({ scripts });

    return new Map([['package.json', text]]);
  };

  it.each<[string, Record<string, string>]>([
    ['a build that reads one config', { build: 'tsc -p tsconfig.build.json' }],
    ['a typecheck of its own, which ours replaces', { typecheck: 'tsc -b' }],
  ])('goes into the config of our files, with %s', (_, scripts) => {
    const {
      contents,
      notices,
      uncovered,
    } = ranOn(LIBRARY_ALONE, scriptsOf(scripts), [], TRACKED, LISTED);
    const tooling = configIn(contents, 'tsconfig.linteljs.json');
    const { include } = configIn(contents, 'tsconfig.json');
    const notice = notices.get('tsconfig.json');

    expect(tooling['extends']).toBe('./tsconfig.json');
    expect(tooling['include']).toContain('tests/**/*');
    expect(tooling['include']).not.toContain('src/index.ts');
    expect(include).toStrictEqual(['src']);
    expect(notice).toContain('where ESLint finds linteljs\'s own files, tests/**/*.');
    expect(uncovered).toStrictEqual([]);
  });

  it('stays in that config on a second run', () => {
    const { contents: first } = ranOn(LIBRARY_ALONE, new Map(), [], TRACKED, LISTED);
    const { 'tsconfig.json': root = '', 'tsconfig.linteljs.json': tooling = '' } = first;
    const { contents } = ranOn({
      'tsconfig.json': root,
      'tsconfig.linteljs.json': tooling,
    }, new Map(), [], TRACKED, LISTED);

    expect(contents['tsconfig.linteljs.json']).toBe(tooling);
    expect(tooling).toContain('tests/**/*');
  });

  it('takes in a root config that the one config to hold them all leaves out', () => {
    const { contents } = ranOn({
      'tsconfig.json': SOLUTION,
      'tsconfig.app.json': '{ "exclude": ["own.config.ts"] }',
      'tsconfig.node.json': '{ "include": ["vite.config.ts"] }',
    }, new Map(), [], [...TRACKED, 'own.config.ts']);
    const { include } = configIn(contents, 'tsconfig.linteljs.json');

    expect(include).toContain('own.config.ts');
  });

  it('is named with every script that builds the root', () => {
    const world = scriptsOf({
      build: 'tsc -b .',
      ci: 'tsc -b .',
    });
    const { uncovered } = ranOn(LIBRARY_ALONE, world, [], [...TRACKED, 'demo/a.ts'], LISTED);

    expect(uncovered).toHaveLength(1);
    expect(uncovered[0]).toContain('demo/**/*, tests/**/*: no tsconfig.json takes these in');
    expect(uncovered[0]).toContain('Your build, ci script builds every config');
  });

  it('gets that config where the project\'s own holds all of ours', () => {
    const text = JSON.stringify({
      compilerOptions: { allowImportingTsExtensions: true },
      exclude: ['tests'],
    });
    const { contents } = ranOn({ 'tsconfig.json': text }, new Map(), [], TRACKED, LISTED);
    const { include } = configIn(contents, 'tsconfig.linteljs.json');

    expect(include).toContain('tests/**/*');
  });

  it.each([
    'tsc -b .',
    'tsc -b && tsc -b tsconfig.other.json',
    'tsc --noEmit -b',
  ])('stays out where %s builds it', (build) => {
    const world = scriptsOf({
      build,
      dev: 'vite',
    });
    const { contents, uncovered } = ranOn(LIBRARY_ALONE, world, [], TRACKED, LISTED);
    const { include } = configIn(contents, 'tsconfig.linteljs.json');

    expect(include).not.toContain('tests/**/*');

    expect(uncovered).toStrictEqual([
      'tests/**/*: no tsconfig.json takes these in, so lint finds no types for them and fails. Your build script '
      + 'builds every config tsconfig.json references, which could not hold them: give them a tsconfig.json of '
      + 'their own.',
    ]);
  });

  it('stays out where TypeScript could not say what the config reads, and the run says so', () => {
    const { contents, uncovered } = ranOn(LIBRARY_ALONE, new Map(), [], TRACKED, null);
    const { include } = configIn(contents, 'tsconfig.linteljs.json');

    expect(include).not.toContain('tests/**/*');

    expect(uncovered).toStrictEqual([
      'TypeScript could not list what tsconfig.json takes in, so lint may fail on a file outside it. Once your '
      + 'packages are installed, run this again.',
    ]);
  });

  it('says nothing where every file is held', () => {
    const { uncovered } = ranOn(LIBRARY_ALONE, scriptsOf({ build: 'tsc -b' }), [], ['src/index.ts'], null);

    expect(uncovered).toStrictEqual([]);
  });

  it('is read under the config of a solution that holds the most, whatever its build', () => {
    const { contents, uncovered } = ranOn({
      'tsconfig.json': SOLUTION,
      'tsconfig.node.json': '{ "include": ["vite.config.ts"], "references": [{ "path": "./tsconfig.e2e.json" }] }',
      'tsconfig.app.json': '{ "include": ["src"] }',
      'tsconfig.e2e.json': '{ "include": ["e2e"] }',
    }, scriptsOf({ build: 'tsc -b' }), [], [
      ...TRACKED,
      'src/b.ts',
      'e2e/a.ts',
      'vite.config.ts',
    ]);
    const tooling = configIn(contents, 'tsconfig.linteljs.json');

    expect(tooling['extends']).toBe('./tsconfig.app.json');

    expect(tooling['include']).toStrictEqual([
      '*.config.ts',
      '*.config.mts',
      'scripts/check.ts',
      'tests/**/*',
    ]);

    expect(uncovered).toStrictEqual([]);
  });

  it('stops no build that names what a solution referenced before', () => {
    const configs = {
      'tsconfig.json': SOLUTION,
      'tsconfig.app.json': '{ "include": ["src"] }',
    };
    const world = scriptsOf({
      build: 'tsc -b && vite build',
      dev: 'concurrently "tsc -b -w" "vite"',
    });
    const { builds, notices } = ranOn(configs, world, [], TRACKED);
    const notice = notices.get('tsconfig.json');
    const appNotice = notices.get('tsconfig.app.json');

    expect(appNotice).toBe('tsconfig.app.json keeps your build settings, and gains strict.');
    expect(builds).toStrictEqual({ build: 'tsc -b tsconfig.node.json tsconfig.app.json && vite build' });

    expect(notice).toBe(
      'tsconfig.json keeps your build settings, and references tsconfig.linteljs.json, where ESLint finds linteljs\'s '
      + 'own files, tests/**/*. The `tsc -b` in your dev script stays as it is: where it builds tsconfig.json, it now '
      + 'checks linteljs\'s own files, tests/**/* too, and a type error there stops it. Name the configs it should '
      + 'build.',
    );
  });

  it.each<[string, Record<string, string>, string]>([
    [
      'a solution',
      { 'tsconfig.json': SOLUTION },
      'tsc -b tsconfig.node.json tsconfig.app.json --noEmit && vite build',
    ],
    [
      'no config',
      {},
      'tsc -b --noEmit && vite build',
    ],
  ])('checks in a build what its typecheck did, with %s', (_, texts, expected) => {
    const scripts = {
      build: 'npm run typecheck && vite build',
      typecheck: 'tsc -b --noEmit',
    };
    const { builds, calling } = ranOn(texts, scriptsOf(scripts), [], TRACKED);

    expect(builds).toStrictEqual({ build: expected });
    expect(calling).toStrictEqual([]);
  });

  it('keeps in a build of a solution a typecheck that read no config of it', () => {
    const { builds } = ranOn({ 'tsconfig.json': SOLUTION }, scriptsOf({
      build: 'npm run typecheck',
      typecheck: 'vue-tsc --noEmit',
    }), [], TRACKED);

    expect(builds).toStrictEqual({ build: 'vue-tsc --noEmit' });
  });

  it('says what a script of the gate does to a build that still runs it', () => {
    const { builds, calling } = ranOn(LIBRARY_ALONE, scriptsOf({
      build: 'run-p check "bundle -- {@}"',
      check: 'biome ci',
      dev: 'run-p typecheck "vite"',
      typecheck: 'tsc',
    }), [], TRACKED, LISTED);

    expect(builds).toStrictEqual({});

    expect(calling).toStrictEqual([
      'Your build script runs check, which is linteljs\'s now and runs your build in turn, so the two never end. Put '
      + '`biome ci`, which it ran before, in the place of the call.',
      'Your dev script runs typecheck, which is linteljs\'s now and may check more, such as your tests, so a type '
      + 'error there stops it. Put `tsc`, which it ran before, in the place of the call.',
    ]);
  });

  it('leaves a build that runs ours in a project a run has been through', () => {
    const world = new Map([
      ...scriptsOf({
        build: 'npm run typecheck',
        typecheck: 'tsc',
      }),
      ['linteljs.config.json', '{}'],
    ]);
    const { builds, calling } = ranOn(LIBRARY_ALONE, world, [], TRACKED, LISTED);

    expect(builds).toStrictEqual({});
    expect(calling).toStrictEqual([]);
  });

  it('gives the build of a root with files a config of its own, once', () => {
    const {
      builds,
      calling,
      contents,
      found,
      uncovered,
    } = ranOn(LIBRARY_ALONE, scriptsOf({ build: 'tsc -b' }), [], TRACKED, LISTED);
    const { include } = configIn(contents, 'tsconfig.linteljs.json');
    const build = configIn(contents, 'tsconfig.build.json');
    const text = contents['tsconfig.build.json'] ?? '';
    const again = ranOn(LIBRARY_ALONE, scriptsOf(builds), [], TRACKED, LISTED, text);
    const kept = again.found.get('tsconfig.build.json');
    const isFound = found.has('tsconfig.build.json');

    expect(builds).toStrictEqual({ build: 'tsc -b tsconfig.build.json' });

    expect(build).toStrictEqual({
      extends: './tsconfig.json',
      compilerOptions: { tsBuildInfoFile: './dist/tsconfig.tsbuildinfo' },
    });

    expect(include).toContain('tests/**/*');
    expect(uncovered).toStrictEqual([]);
    expect(isFound).toBe(false);

    expect(calling).toStrictEqual([
      'tsconfig.build.json is what your build reads now, with the files and options of tsconfig.json. That one serves '
      + 'lint and your editor, and leads them to the files your build leaves out.',
    ]);

    expect(again.builds).toStrictEqual({});
    expect(again.calling).toStrictEqual([]);
    expect(again.contents).not.toHaveProperty(['tsconfig.build.json']);
    expect(kept).toBe(text);
  });

  it('is read under the root where that references nothing of the project', () => {
    const text = '{ "files": [], "references": [{ "path": "./tsconfig.linteljs.json" }] }';
    const { contents } = ranOn({ 'tsconfig.json': text }, new Map(), [], TRACKED);
    const tooling = configIn(contents, 'tsconfig.linteljs.json');

    expect(tooling).toMatchObject({ extends: './tsconfig.json' });
    expect(tooling['include']).toContain('src/**/*');
  });

  it('gives its tests the declarations beside its source', () => {
    const declaration = 'src/vite-env.d.ts';
    const tracked = [...TRACKED, declaration];
    const { contents } = ranOn(LIBRARY_ALONE, new Map(), [], tracked, [...LISTED, declaration]);
    const { include } = configIn(contents, 'tsconfig.linteljs.json');

    expect(include).toContain(declaration);
  });

  it.each([
    'jasmine',
    'jest',
    'mocha',
  ])('knows the globals its tests were written with: %s', (name) => {
    const manifest = JSON.stringify({ devDependencies: { [`@types/${name}`]: '^30.0.0' } });
    const world: World = new Map([['package.json', manifest]]);
    const { contents } = ranOn(LIBRARY_ALONE, world, [], TRACKED, LISTED);
    const { compilerOptions } = configIn(contents, 'tsconfig.linteljs.json');

    expect(compilerOptions).toMatchObject({ types: ['node', name] });
  });
});

describe('a project moved past TypeScript 5', () => {
  const compiledOf = (texts: Record<string, string>, source: string): Compiled => {
    const configs = Object.entries(texts)
      .map(([path, text]) => {
        const config = parsedAs(text, isShare) ?? {};
        const compiledConfig: CompiledConfig = {
          text,
          config,
          options: shareOf(config, 'compilerOptions'),
          isWhole: true,
        };
        const entry: [string, CompiledConfig] = [path, compiledConfig];

        return entry;
      });
    const compiled: Compiled = {
      configs: new Map(configs),
      sources: new Map([['src/index.ts', source]]),
      hasTypes: true,
    };

    return compiled;
  };

  const SET = '"module": "esnext", "target": "es2022"';

  it('writes what each of its configs left to TypeScript, and names it', () => {
    const texts = {
      'tsconfig.json': `{ "compilerOptions": { ${SET} }, "include": ["src"] }`,
    };
    const all = {
      ...texts,
      'tsconfig.server.json': `{ "compilerOptions": { ${SET}, "outFile": "a.js" }, "include": ["src"] }`,
      'tsconfig.whole.json': `{ "compilerOptions": { ${SET}, "strict": true, "types": [] }, "include": ["src"] }`,
    };
    const compiled = compiledOf(all, '');
    const {
      contents,
      found,
      notices,
      refused,
    } = ranOn(texts, new Map(), [], [], [], null, compiled);
    const root = configIn(contents, 'tsconfig.json');
    const server = configIn(contents, 'tsconfig.server.json');
    const kept = ' TypeScript 5 took these by itself and 6 does not, so it now sets them: ';
    const paths = [...found.keys()];
    const rootNotice = notices.get('tsconfig.json');
    const serverNotice = notices.get('tsconfig.server.json');

    expect(root).toMatchObject({
      compilerOptions: {
        strict: true,
        types: ['*'],
      },
    });

    expect(server).toMatchObject({
      compilerOptions: {
        strict: false,
        types: ['*'],
      },
    });

    expect(contents).not.toHaveProperty(['tsconfig.whole.json']);
    expect(paths).toStrictEqual(['tsconfig.json', 'tsconfig.server.json']);
    expect(rootNotice).toContain(`${kept}types ["*"].`);

    expect(serverNotice).toBe(
      `tsconfig.server.json keeps your build settings, and gains strict, types, ignoreDeprecations.${kept}strict `
      + 'false, types ["*"]. `ignoreDeprecations` has TypeScript 6 take the options it deprecates, and 7 will not.',
    );

    expect(refused).toHaveLength(1);
  });

  it('writes a config that nothing references, and that only gains a default', () => {
    const texts = {
      'tsconfig.json': `{ "compilerOptions": { ${SET}, "strict": true, "types": [] }, "include": ["src"] }`,
    };
    const all = {
      ...texts,
      'e2e/tsconfig.json': `{ "compilerOptions": { ${SET}, "strict": true }, "include": ["."] }`,
    };
    const { contents, notices } = ranOn(texts, new Map(), [], [], [], null, compiledOf(all, ''));
    const written = configIn(contents, 'e2e/tsconfig.json');
    const notice = notices.get('e2e/tsconfig.json');

    expect(written).toStrictEqual({
      compilerOptions: {
        module: 'esnext',
        target: 'es2022',
        strict: true,
        types: ['*'],
      },
      include: ['.'],
    });

    expect(notice).toBe('e2e/tsconfig.json keeps your build settings, and gains types. TypeScript 5 took these by '
      + 'itself and 6 does not, so it now sets them: types ["*"].');
  });

  it('has TypeScript 6 take the options it deprecates', () => {
    const app = `{ "compilerOptions": { ${SET}, "strict": true, "types": [], "baseUrl": "." }, "include": ["src"] }`;
    const texts = { 'tsconfig.json': '{ "files": [], "references": [] }' };
    const all = {
      ...texts,
      'tsconfig.app.json': app,
    };
    const { contents, notices } = ranOn(texts, new Map(), [], [], [], null, compiledOf(all, ''));
    const written = configIn(contents, 'tsconfig.app.json');
    const notice = notices.get('tsconfig.app.json');

    expect(written).toMatchObject({
      compilerOptions: {
        baseUrl: '.',
        ignoreDeprecations: '6.0',
      },
    });

    expect(notice).toBe('tsconfig.app.json keeps your build settings, and gains ignoreDeprecations. '
      + '`ignoreDeprecations` has TypeScript 6 take the options it deprecates, and 7 will not.');
  });

  it('gets its own configs alone, and none of the standard, where the run writes no config of ours', () => {
    const texts = {
      'tsconfig.json': `{ "compilerOptions": { ${SET}, "strict": true, "baseUrl": "." }, "include": ["src"] }`,
      'tsconfig.old.json': `{ "compilerOptions": { ${SET}, "strict": true, "types": [], "outFile": "a.js" } }`,
      'tsconfig.whole.json': `{ "compilerOptions": { ${SET}, "strict": true, "types": [] }, "include": ["src"] }`,
    };
    const { changes, notices } = movedConfigsOf(compiledOf(texts, ''), new Map(), ['src/index.ts']);
    const [change] = changes;
    const written = parsedAs(textOf(change?.content), isShare);
    const [
      gained,
      old,
      dropped,
    ] = notices;

    expect(changes).toHaveLength(2);

    expect(change).toMatchObject({
      kind: 'conflict',
      path: 'tsconfig.json',
      needsApproval: true,
    });

    expect(written).toStrictEqual({
      compilerOptions: {
        module: 'esnext',
        target: 'es2022',
        strict: true,
        baseUrl: '.',
        types: ['*'],
        ignoreDeprecations: '6.0',
      },
      include: ['src'],
    });

    expect(notices).toHaveLength(4);

    expect(gained).toBe('tsconfig.json keeps your build settings, and gains types, ignoreDeprecations. TypeScript 5 '
      + 'took these by itself and 6 does not, so it now sets them: types ["*"]. `ignoreDeprecations` has TypeScript 6 '
      + 'take the options it deprecates, and 7 will not.');

    expect(old).toContain('tsconfig.old.json keeps your build settings, and gains ignoreDeprecations. `ignore');
    expect(dropped).toContain('tsconfig.json sets what TypeScript 7 drops');
  });

  it('keeps a call of a whole package building, in the config others extend', () => {
    const texts = {
      'tsconfig.json': `{ "compilerOptions": { ${SET}, "strict": true, "types": [] }, "include": ["src"] }`,
      'tsconfig.build.json': '{ "extends": "./tsconfig.json" }',
      'tsconfig.old.json': '{ "extends": "./tsconfig.json", "compilerOptions": { "ignoreDeprecations": "5.0" } }',
    };
    const inherited: Share = {
      module: 'esnext',
      target: 'es2022',
      strict: true,
      types: [],
    };
    const compiled = compiledOf(texts, "import * as express from 'express';\nexpress();");
    const configs = [...compiled.configs]
      .map(([path, config]) => {
        const entry: [string, CompiledConfig] = [path, {
          ...config,
          options: {
            ...inherited,
            ...config.options,
          },
        }];

        return entry;
      });
    const whole: Compiled = {
      ...compiled,
      configs: new Map(configs),
    };
    const { changes, notices } = movedConfigsOf(whole, new Map(), ['src/index.ts']);
    const paths = changes
      .map(({ path }) => {
        return path;
      });
    const [change] = changes;
    const written = textOf(change?.content);
    const [
      gained,
      raised,
      dropped,
      calling,
    ] = notices;

    expect(paths).toStrictEqual(['tsconfig.json', 'tsconfig.old.json']);
    expect(written).toContain('"esModuleInterop": false,\n    "ignoreDeprecations": "6.0"');
    expect(notices).toHaveLength(4);
    expect(gained).toContain('gains esModuleInterop, ignoreDeprecations.');
    expect(raised).toContain('tsconfig.old.json keeps your build settings, and gains ignoreDeprecations.');
    expect(dropped).toContain('\n    esModuleInterop: remove it, and import');
    expect(calling).toContain('src/index.ts: calls a package imported with `import * as`, which TypeScript 7 refuses.');
  });

  it('says that it could not keep ES5', () => {
    const texts = { 'tsconfig.json': '{ "include": ["src"] }' };
    const { contents, notices } = ranOn(texts, new Map(), [], [], [], null, compiledOf(texts, ''));
    const root = configIn(contents, 'tsconfig.json');
    const notice = notices.get('tsconfig.json');

    expect(root).toMatchObject({ compilerOptions: { target: 'es2015' } });
    expect(notice).toContain('It took ES5 as the target, and es2015 is the oldest 6 takes.');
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
