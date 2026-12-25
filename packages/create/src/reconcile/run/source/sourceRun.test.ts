import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Tree } from '../../../verify/constants';
import { type Sources } from '../../utils/sourceUtils';

import { emptyGatesOf, sourceRun } from './sourceRun';

const SCRIPTS = {
  'lint:types': 'node scripts/checkBannedPatterns.ts src',
  'lint:css': 'stylelint "src/**/*.{css,vue}" --allow-empty-input',
};

const COVERAGE = `coverage: {
  include: ['src/**/*.{ts,vue}'],
  exclude: ['**/*.test.*', 'src/app/layout.tsx', '!src/typings/**'],
}
`;

// Its comment names a gate, and its paths are none of a gate's.
const UNGATED = `// "lint:css"
roots: ['src/app'],
`;

const treeOf = (scripts: Readonly<Record<string, string>> = SCRIPTS): Tree => {
  const source = 'shells/next/base';
  const tree: Tree = {
    writes: [
      {
        path: 'package.json',
        content: JSON.stringify({ scripts }),
        source,
      },
      {
        path: 'vitest.config.ts',
        content: COVERAGE,
        source,
      },
      {
        path: 'next.config.ts',
        content: COVERAGE,
        source,
      },
      {
        path: 'jest.config.js',
        content: UNGATED,
        source,
      },
    ],
    projects: [],
  };

  return tree;
};

const sourcesIn = (folders: string[], files: string[] = []): Sources => {
  const sources: Sources = {
    folders,
    files,
  };

  return sources;
};

it.each([
  ['in src/ alone', sourcesIn(['src'])],
  ['nowhere yet', sourcesIn([])],
])('leaves every gate as it is with the source %s', (_, sources) => {
  const tree = treeOf();
  const sourced = sourceRun(tree, sources);

  expect(sourced).toBe(tree);
});

it('points every gate at the folders and files that hold the source', () => {
  const { writes } = sourceRun(treeOf(), sourcesIn(['app', 'my lib'], [
    'App.vue.css',
    'env.ts',
    'globals.css',
    'proxy.ts',
  ]));
  const [
    manifest,
    config,
    other,
    ungated,
  ] = writes;
  const scripts = JSON.stringify({
    scripts: {
      'lint:types': 'node scripts/checkBannedPatterns.ts app "my lib" env.ts proxy.ts',
      'lint:css': 'stylelint "{app,my lib}/**/*.{css,vue}" "App.vue.css" "globals.css" --allow-empty-input',
    },
  });

  expect(manifest?.content).toBe(scripts);

  expect(config?.content).toBe(`coverage: {
  include: ['{app,my lib}/**/*.{ts,vue}', 'env.ts', 'proxy.ts'],
  exclude: ['**/*.test.*', 'app/layout.tsx', '!typings/**'],
}
`);

  expect(other?.content).toBe(COVERAGE);
  expect(ungated?.content).toBe(UNGATED);
});

it.each([
  [
    'src/ and another folder',
    sourcesIn(['lib', 'src']),
    '{lib,src}/**/*.{ts,vue}',
  ],
  [
    'root files alone',
    sourcesIn([], ['App.tsx']),
    'src/**/*.{ts,vue}\', \'App.tsx',
  ],
  [
    'src/ and a root file',
    sourcesIn(['src'], ['proxy.ts']),
    'src/**/*.{ts,vue}\', \'proxy.ts',
  ],
])('covers %s', (_, sources, expected) => {
  const { writes } = sourceRun(treeOf(), sources);
  const config = writes
    .find(({ path }) => {
      return path === 'vitest.config.ts';
    });

  expect(config?.content).toContain(`include: ['${expected}']`);
  expect(config?.content).toContain("'src/app/layout.tsx', '!src/typings/**'");
});

it('points the coverage of Jest there too', () => {
  const tree: Tree = {
    writes: [{
      path: 'jest.config.js',
      content: "collectCoverageFrom: ['src/**/*.{ts,tsx}'],",
      source: 'shells/expo/base',
    }],
    projects: [],
  };
  const { writes: [config] } = sourceRun(tree, sourcesIn(['app']));

  expect(config?.content).toBe("collectCoverageFrom: ['app/**/*.{ts,tsx}'],");
});

describe('emptyGatesOf', () => {
  it('says that no gate finds a file in a project with no source', () => {
    const notices = emptyGatesOf(treeOf(), [], sourcesIn([]));

    expect(notices).toStrictEqual([
      'lint:types, lint:css and the coverage look in src/, and this project has no source file yet: '
      + 'they check nothing until it does.',
    ]);
  });

  it('says where no stylesheet is', () => {
    const paths = [
      'app/page.tsx',
      'app/page.css.ts',
      'app-old/page.css',
      'public/reset.css',
    ];
    const notices = emptyGatesOf(treeOf(), paths, sourcesIn(['app'], ['proxy.ts']));

    expect(notices).toStrictEqual([
      'lint:css checks nothing yet: there is no stylesheet where this project keeps its source (app, proxy.ts).',
    ]);
  });

  it.each([
    [
      'a stylesheet in a folder',
      treeOf(),
      ['app/page.tsx', 'app/page.css'],
    ],
    [
      'a component that may hold one',
      treeOf(),
      ['app/page.vue'],
    ],
    [
      'a stylesheet at the root',
      treeOf(),
      ['globals.css'],
    ],
    [
      'no Stylelint gate',
      treeOf({}),
      [],
    ],
  ])('says nothing with %s', (_, tree, paths) => {
    const notices = emptyGatesOf(tree, paths, sourcesIn(['app'], ['globals.css']));

    expect(notices).toStrictEqual([]);
  });

  it.each([
    [
      'folders alone',
      sourcesIn(['app']),
      'app/page.css',
    ],
    [
      'one of two folders',
      sourcesIn(['app', 'lib']),
      'lib/page.css',
    ],
    [
      'root files alone',
      sourcesIn([], ['globals.css']),
      'globals.css',
    ],
  ])('says nothing with the stylesheet in %s', (_, sources, path) => {
    const notices = emptyGatesOf(treeOf(), [path], sources);

    expect(notices).toStrictEqual([]);
  });
});
