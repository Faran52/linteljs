import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { type Tree } from '../../../../verify/constants';
import { type Tsconfigs, type World } from '../../../types';

import { aliasesFor, aliasFoldersOf } from './aliasUtils';

const OURS: Share = {
  compilerOptions: {
    paths: {
      '@lib/*': ['./src/lib/*'],
      '@odd': './src/odd',
      '@parts/*': ['./src/*/parts'],
      '@ui': ['./src/ui', 1],
    },
  },
};

const TREE: Tree = {
  writes: [
    {
      path: 'tsconfig.json',
      content: JSON.stringify(OURS),
      source: 'assemble/write/tsconfig',
    },
    {
      path: 'vite.config.ts',
      content: 'resolve: { tsconfigPaths: true }\n',
      source: 'shells/vite-react/base',
    },
    {
      path: 'playwright.config.ts',
      content: 'export default {};\n',
      source: 'shared/e2e/playwright',
    },
    {
      path: 'package.json',
      content: '{ "devDependencies": { "vite-tsconfig-paths": "^6.0.0" } }',
      source: 'assemble/write/package-json',
    },
  ],
  projects: [],
};

const TSCONFIGS: Tsconfigs = {
  texts: new Map(),
  folders: new Set(['src/lib']),
  listed: [],
  build: null,
};

it('names the folder each alias of ours reads', () => {
  const folders = aliasFoldersOf(TREE);

  expect(folders).toStrictEqual([
    'src/lib',
    'src/*/parts',
    'src/ui',
  ]);
});

it.each<[string, World, Share]>([
  [
    'no build config of its own',
    new Map([
      ['package.json', '{}'],
      ['playwright.config.ts', 'export default {};'],
      ['tsconfig.json', '{}'],
    ]),
    { '@lib/*': ['./src/lib/*'] },
  ],
  [
    'one that follows the paths',
    new Map([['vite.config.ts', 'import paths from "vite-tsconfig-paths"']]),
    {
      '@lib/*': ['./src/lib/*'],
    },
  ],
  [
    'one that does not',
    new Map([['vite.config.ts', 'export default {}']]),
    {},
  ],
])('gives a project the aliases of the folders it has, with %s', (_, world, expected) => {
  const aliases = aliasesFor(OURS, TREE, world, TSCONFIGS);

  expect(aliases).toStrictEqual(expected);
});
