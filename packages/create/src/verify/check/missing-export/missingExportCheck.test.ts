import {
  expect,
  it,
} from 'vitest';

import { type TreeShare, type TreeWrite } from '../../constants';

import { missingExportCheck } from './missingExportCheck';

const foundIn = (files: Record<string, string>, shares: TreeShare[] = []): string[] => {
  const tree = {
    writes: Object.entries(files)
      .map(([path, content]) => {
        const write: TreeWrite = {
          path,
          content,
          source: 'shells/expo/base',
        };

        return write;
      }),
    projects: [
      {
        dir: '.',
        shares,
      },
    ],
  };

  return missingExportCheck(tree)
    .map(({ path, detail }) => {
      return `${path}: ${detail}`;
    });
};

const tsconfig = JSON.stringify({ compilerOptions: { paths: { '@lib/*': ['./src/lib/*'] } } });

it('finds a name taken from a placed file that does not export it', () => {
  const tree = {
    writes: [
      {
        path: 'src/data.ts',
        content: 'export const browserClient = 1;\nconst queryClient = 2;',
        source: 'app/react/data',
      },
      {
        path: '__mocks__/setupQuery.ts',
        content: 'import { queryClient, browserClient } from \'../src/data\';',
        source: 'shells/expo/data',
      },
    ],
    projects: [],
  };

  const findings = missingExportCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-export',
      path: '__mocks__/setupQuery.ts',
      detail: 'queryClient is not exported by ../src/data',
    },
  ]);
});

it('finds a renamed export behind an alias and a mock\'s real module', () => {
  const found = foundIn({
    'tsconfig.json': tsconfig,
    'src/lib/data.ts': 'export const browserClient = 1;',
    '__mocks__/setupQuery.ts': 'const { queryClient } = jest.requireActual<typeof Data>(\'@lib/data\');',
  });

  expect(found).toEqual(['__mocks__/setupQuery.ts: queryClient is not exported by @lib/data']);
});

it('finds one behind an import the package.json maps', () => {
  const found = foundIn({
    'package.json': JSON.stringify({ imports: { '#lib/*': './src/lib/*' } }),
    'src/lib/store.ts': 'export const useCounter = 1;',
    '__mocks__/Probe.svelte': '<script lang="ts">import { useCount, useCounter } from \'#lib/store.ts\';</script>',
  });

  expect(found).toEqual(['__mocks__/Probe.svelte: useCount is not exported by #lib/store.ts']);
});

it('follows `export *` through files, round a cycle too', () => {
  const found = foundIn({
    'src/index.ts': 'export * from \'./a\';\nexport * from \'./b\';',
    'src/a.ts': 'export const one = 1;\nexport * from \'./index\';',
    'src/b.ts': 'export const two = 2;',
    'src/main.ts': 'import { one, two, three } from \'./index\';',
  });

  expect(found).toEqual(['src/main.ts: three is not exported by ./index']);
});

it('takes every name from a package, a generated file, a file that is no code and an `export *` of a package', () => {
  const found = foundIn(
    {
      'src/barrel.ts': 'export * from \'zustand\';',
      'src/data.json': '{}',
      'src/main.ts': [
        'import { a } from \'react\';',
        'import { b } from \'./barrel\';',
        'import { c } from \'./data.json\';',
        'import { d } from \'./routeTree.gen\';',
        'import { e } from \'./absent\';',
      ].join('\n'),
    },
    [
      {
        source: 'shells/vite-react/router',
        share: { generated: ['src/routeTree.gen.ts'] },
      },
    ],
  );

  expect(found).toEqual([]);
});

it('reads code files alone', () => {
  const found = foundIn({
    'src/one.ts': 'export const one = 1;',
    'README.md': 'import { two } from \'./src/one\';',
  });

  expect(found).toEqual([]);
});
