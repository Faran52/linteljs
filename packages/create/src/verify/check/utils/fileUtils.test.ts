import {
  expect,
  it,
} from 'vitest';

import {
  fileAt,
  filesOf,
  isFile,
} from './fileUtils';

const files = new Map([
  ['src/config.json', '{}'],
  ['src/button.tsx', ''],
  ['src/ui/index.ts', ''],
  ['src/page.ts', ''],
]);

it('finds the path itself, an added extension, an index file and a .js spelling of a TypeScript source', () => {
  const found = [
    'src/config.json',
    'src/button',
    './src/ui',
    'src/page.js',
  ]
    .map((base) => {
      return isFile(files, base);
    });

  expect(found).toEqual([
    true,
    true,
    true,
    true,
  ]);
});

it('answers the path it found, the exact one first', () => {
  const both = new Map([
    ['src/page.js', ''],
    ['src/page.ts', ''],
    ['index.ts', ''],
  ]);
  const found = [
    './src/page.js',
    'src/page',
    '.',
    'src/none',
  ]
    .map((base) => {
      return fileAt(both, base);
    });

  expect(found).toEqual([
    'src/page.js',
    'src/page.ts',
    'index.ts',
    undefined,
  ]);
});

it('finds a single-file component only by its full name', () => {
  const components = new Map([
    ['src/Island.vue', ''],
    ['src/Panel.svelte', ''],
    ['src/Layout.astro', ''],
    ['src/menu/index.vue', ''],
  ]);
  const found = [
    'src/Island.vue',
    'src/Panel.svelte',
    'src/Layout.astro',
    'src/Island',
    'src/Panel',
    'src/Layout',
    'src/menu',
    'src/Island.js',
  ]
    .filter((base) => {
      return isFile(components, base);
    });

  expect(found).toEqual([
    'src/Island.vue',
    'src/Panel.svelte',
    'src/Layout.astro',
  ]);
});

it('finds nothing for a path the files lack', () => {
  const found = isFile(files, 'src/missing');

  expect(found).toBe(false);
});

it('holds every write, and every generated path under the project directory unless a write has it', () => {
  const tree = {
    writes: [
      {
        path: 'apps/web/src/main.ts',
        content: 'run();',
        source: 'shells/vite-react/base',
      },
    ],
    projects: [
      {
        dir: 'apps/web',
        shares: [
          { source: 'shells/vite-react', share: {} },
          { source: 'shells/vite-react/router', share: { generated: ['src/routeTree.gen.ts', 'src/main.ts'] } },
        ],
      },
    ],
  };

  const held = filesOf(tree);
  const entries = Object.fromEntries(held);

  expect(entries).toEqual({
    'apps/web/src/main.ts': 'run();',
    'apps/web/src/routeTree.gen.ts': '',
  });
});

it('holds the generated paths of every project, each under its own directory', () => {
  const shares = [
    { source: 'shells/next', share: { generated: ['next-env.d.ts'] } },
  ];
  const tree = {
    writes: [],
    projects: [
      { dir: 'apps/web', shares },
      { dir: 'apps/admin', shares },
    ],
  };

  const held = filesOf(tree);
  const paths = [...held.keys()];

  expect(paths).toEqual(['apps/web/next-env.d.ts', 'apps/admin/next-env.d.ts']);
});

it.each([
  '.ts',
  '.tsx',
  '.d.ts',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
])('finds a file whose %s the path leaves out', (extension) => {
  const found = isFile(new Map([[`src/page${extension}`, '']]), 'src/page');

  expect(found).toBe(true);
});

it.each([
  [
    'a module spelling of its source',
    'src/page.mjs',
    'src/page.mts',
  ],
  [
    'the types beside a script',
    'src/legacy.js',
    'src/legacy.js.d.ts',
  ],
])('finds %s', (_name, base, path) => {
  const found = isFile(new Map([[path, '']]), base);

  expect(found).toBe(true);
});

it('reads .js as a spelling only at the end of the path', () => {
  const found = isFile(new Map([['src/chart/legend.ts', '']]), 'src/chart.js/legend');

  expect(found).toBe(false);
});
