import {
  expect,
  it,
} from 'vitest';

import { type TreeWrite } from '../../constants';

import { unresolvedImportCheck } from './unresolvedImportCheck';

const written = (files: Record<string, string>): TreeWrite[] => {
  return Object.entries(files)
    .map(([path, content]) => {
      const write: TreeWrite = {
        path,
        content,
        source: 'shells/vite-react/base',
      };

      return write;
    });
};

const manifest = JSON.stringify({
  name: 'my-app',
  imports: { '#mocks/*': './__mocks__/*.ts' },
  dependencies: { 'react': '^19.0.0', '@tanstack/react-query': '^5.0.0' },
  devDependencies: { '@types/lodash': '^4.0.0' },
  peerDependencies: { vitest: '^4.0.0' },
});

const tsconfig = JSON.stringify({
  compilerOptions: {
    paths: {
      '@ui/*': ['./src/components/ui/*'],
      '@config': ['./src/config/index.ts'],
    },
  },
});

const resolvingSource = [
  'import { useState } from \'react\';',
  'import type { QueryClient } from "@tanstack/react-query";',
  'import { debounce } from \'lodash/debounce\';',
  'import { readFile } from \'node:fs/promises\';',
  'import path from \'path\';',
  'import { type Tool } from \'claude-code\';',
  'import { Button } from \'@ui/button\';',
  'import { config } from \'@config\';',
  'import { handlers } from \'#mocks/handlers\';',
  'import { expect } from \'vitest\';',
  'import { name } from \'my-app/package.json\';',
  'import \'./styles.css\';',
  'import { helper } from \'./utils\';',
  'import { page } from \'./pages/index.js\';',
  'export * from \'../shared/types\';',
  'const lazy = import(\'/src/lazy\');',
  'const old = require(\'./legacy.cjs\');',
].join('\n');

const files = {
  'package.json': manifest,
  'tsconfig.json': tsconfig,
  'src/main.ts': resolvingSource,
  'src/styles.css': 'body {}',
  'src/utils/index.ts': 'export const helper = 1;',
  'src/pages/index.ts': 'export const page = 1;',
  'shared/types.d.ts': 'export type A = 1;',
  'src/lazy.tsx': 'export {};',
  'src/legacy.cjs': 'module.exports = {};',
  'src/components/ui/button.tsx': 'export const Button = 1;',
  'src/config/index.ts': 'export const config = 1;',
  '__mocks__/handlers.ts': 'export const handlers = [];',
  'index.html': '<script type="module" src="/src/missing.ts"></script>',
};

it('resolves relative, root, builtin, host, alias, package import and declared dependency specifiers', () => {
  const tree = {
    writes: written(files),
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };

  const findings = unresolvedImportCheck(tree);

  expect(findings).toEqual([]);
});

it('finds every specifier that names no placed file and no declared dependency', () => {
  const tree = {
    writes: written({
      ...files,
      'src/broken.ts': [
        'import { a } from \'./absent\';',
        'import type { B } from \'zod\';',
        'import { C } from \'@ui/card\';',
        'import { d } from \'#unknown/d\';',
        'import { e } from \'@configs\';',
        'import { f } from \'@ui\';',
      ].join('\n'),
      'packages/lib/src/index.ts': 'import { g } from \'react\';',
      'packages/lib/package.json': '{"name":"lib"}',
    }),
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };

  const findings = unresolvedImportCheck(tree);

  const unresolved = findings
    .map((finding) => {
      const specifier = finding.detail.slice(0, finding.detail.indexOf(' '));

      return `${finding.path}: ${specifier}`;
    });

  expect(unresolved).toEqual([
    'src/broken.ts: ./absent',
    'src/broken.ts: zod',
    'src/broken.ts: @ui/card',
    'src/broken.ts: #unknown/d',
    'src/broken.ts: @configs',
    'src/broken.ts: @ui',
    'packages/lib/src/index.ts: react',
  ]);

  expect(findings[0]).toEqual({
    check: 'unresolved-import',
    path: 'src/broken.ts',
    detail: './absent resolves to no placed file and no declared dependency',
  });
});

it('finds a bare specifier in a tree with no package.json or tsconfig.json', () => {
  const tree = {
    writes: written({ 'src/main.ts': 'import { useState } from \'react\';' }),
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };

  const findings = unresolvedImportCheck(tree);

  expect(findings).toHaveLength(1);
});

it('accepts a specifier under a virtual module prefix a share declares, and only there', () => {
  const tree = {
    writes: written({
      'package.json': manifest,
      'src/routes/+page.ts': 'import { goto } from \'$app/navigation\';\nimport { env } from \'$env/static/public\';',
    }),
    projects: [
      {
        dir: '.',
        shares: [{ source: 'shells/sveltekit', share: { virtualModules: ['$app/'] } }],
      },
    ],
  };

  const findings = unresolvedImportCheck(tree);
  const details = findings
    .map((finding) => {
      return finding.detail;
    });

  expect(details).toEqual(['$env/static/public resolves to no placed file and no declared dependency']);
});

it('resolves an import of a file a share declares as generated, and only that file', () => {
  const tree = {
    writes: written({
      'src/App.tsx': 'import { routeTree } from \'./routeTree.gen\';\nimport { other } from \'./other.gen\';',
    }),
    projects: [
      {
        dir: '.',
        shares: [
          {
            source: 'shells/vite-react/router/tanstack-router',
            share: { generated: ['src/routeTree.gen.ts'] },
          },
        ],
      },
    ],
  };

  const findings = unresolvedImportCheck(tree);
  const details = findings
    .map((finding) => {
      return finding.detail;
    });

  expect(details).toEqual(['./other.gen resolves to no placed file and no declared dependency']);
});

it('takes a virtual module only in the project whose share declares it', () => {
  const tree = {
    writes: written({
      'apps/kit/src/env.ts': 'import { page } from \'$app/state\';',
      'apps/kit-docs/src/env.ts': 'import { page } from \'$app/state\';',
    }),
    projects: [
      {
        dir: 'apps/kit',
        shares: [
          {
            source: 'shells/sveltekit',
            share: { virtualModules: ['$app/'] },
          },
        ],
      },
      {
        dir: 'apps/kit-docs',
        shares: [],
      },
    ],
  };

  const findings = unresolvedImportCheck(tree);
  const paths = findings
    .map((finding) => {
      return finding.path;
    });

  expect(paths).toEqual(['apps/kit-docs/src/env.ts']);
});
