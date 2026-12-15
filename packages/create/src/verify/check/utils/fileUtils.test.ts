import {
  expect,
  it,
} from 'vitest';

import { filesOf, isFile } from './fileUtils';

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
    dir: 'apps/web',
    shares: [
      { source: 'shells/vite-react', share: {} },
      { source: 'shells/vite-react/router', share: { generated: ['src/routeTree.gen.ts', 'src/main.ts'] } },
    ],
  };

  const held = filesOf(tree);
  const entries = Object.fromEntries(held);

  expect(entries).toEqual({
    'apps/web/src/main.ts': 'run();',
    'apps/web/src/routeTree.gen.ts': '',
  });
});
