import { expect, it } from 'vitest';

import { textOf } from '@utils/contentUtils';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { type World } from '../../types';

import { additionRun } from './additionRun';

const KEPT = [
  'apps/mobile/eslint.config.ts',
  'apps/mobile/src/main.ts',
  'linteljs.config.json',
  'pnpm-workspace.yaml',
  '.yarnrc.yml',
  'bunfig.toml',
  '.gitignore',
  'AGENTS.md',
  'CLAUDE.md',
  'apps/web/AGENTS.md',
  'apps/web/CLAUDE.md',
  '.cursor/rules/linteljs-testing.mdc',
];

const LEFT = [
  'apps/web/eslint.config.ts',
  'apps/web/package.json',
  'apps/mobile-admin/tsconfig.json',
  'eslint.config.ts',
  '.husky/pre-commit',
];

const REFERENCE = 'plugins/linteljs/skills/linteljs/references/gone.md';

const writeOf = (path: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content: 'new\n',
    source: 'shells/expo/base',
  };

  return write;
};

it('keeps the changes to the new project, the shared root files and the agent files, and no other', () => {
  const tree: Tree = {
    writes: [...KEPT, ...LEFT].map(writeOf),
    projects: [],
  };
  const world: World = new Map([
    ['apps/web/eslint.config.ts', 'edited\n'],
    ['apps/web/package.json', 'not JSON\n'],
    ['eslint.config.ts', 'edited\n'],
    [REFERENCE, 'ours\n'],
  ]);

  const changes = additionRun(tree, world, 'apps/mobile');
  const paths = changes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toStrictEqual([...KEPT, REFERENCE]);
});

it('adds to the root package.json only what it lacks', () => {
  const content = JSON.stringify({
    scripts: {
      check: 'ours',
      lint: 'ours',
    },
  });
  const tree: Tree = {
    writes: [{
      ...writeOf('package.json'),
      content,
    }],
    projects: [],
  };
  const current = JSON.stringify({
    scripts: { lint: 'edited' },
    devDependencies: { prettier: '3' },
  });
  const world: World = new Map([['package.json', current]]);
  const [change] = additionRun(tree, world, 'apps/mobile');
  const written = change?.kind === 'update' ? textOf(change.content) : '';
  const manifest: unknown = JSON.parse(written);

  expect(manifest).toStrictEqual({
    scripts: {
      lint: 'edited',
      check: 'ours',
    },
    devDependencies: { prettier: '3' },
  });
});

it('keeps the version the catalog holds, and has the new project say the one it cannot share', () => {
  const tree: Tree = {
    writes: [
      {
        ...writeOf('pnpm-workspace.yaml'),
        content: "catalog:\n  'typescript': '~6.0.3'\n",
      },
      {
        ...writeOf('apps/mobile/package.json'),
        content: '{ "devDependencies": { "typescript": "catalog:" } }',
      },
    ],
    projects: [],
  };
  const world: World = new Map([['pnpm-workspace.yaml', "catalog:\n  'typescript': '^5.9.0'\n"]]);
  const changes = additionRun(tree, world, 'apps/mobile');

  expect(changes).toStrictEqual([{
    kind: 'create',
    path: 'apps/mobile/package.json',
    content: '{\n  "devDependencies": {\n    "typescript": "~6.0.3"\n  }\n}\n',
    needsApproval: false,
  }]);
});

it('takes the version a pinning project has on disk, unless the new one pins its own', () => {
  const versions = { react: '19.3.0' };
  const content = '{ "dependencies": { "react": "19.3.0" } }';
  const tree: Tree = {
    writes: ['apps/admin/package.json', 'apps/watch/package.json']
      .map((path) => {
        const write: TreeWrite = {
          ...writeOf(path),
          content,
        };

        return write;
      }),
    projects: [
      {
        dir: 'apps/mobile',
        shares: [{
          source: 'shells/expo',
          share: { versions },
        }],
      },
      {
        dir: 'apps/admin',
        shares: [],
      },
      {
        dir: 'apps/watch',
        shares: [{
          source: 'shells/expo',
          share: { versions },
        }],
      },
    ],
  };
  const world: World = new Map([['apps/mobile/package.json', '{ "dependencies": { "react": "19.2.0" } }']]);
  const beside = additionRun(tree, world, 'apps/admin');
  const pinning = additionRun(tree, world, 'apps/watch');

  expect(beside).toMatchObject([{ content: '{\n  "dependencies": {\n    "react": "19.2.0"\n  }\n}\n' }]);
  expect(pinning).toMatchObject([{ content: '{\n  "dependencies": {\n    "react": "19.3.0"\n  }\n}\n' }]);
});

it('changes nothing in the folder of a recorded project that has no package.json', () => {
  const tree: Tree = {
    writes: [
      'apps/mobile/src/main.ts',
      'packages/ui/AGENTS.md',
      'packages/ui/CLAUDE.md',
    ].map(writeOf),
    projects: [
      {
        dir: 'apps/mobile',
        shares: [],
      },
      {
        dir: 'packages/ui',
        shares: [],
      },
    ],
  };
  const world: World = new Map([['packages/ui/AGENTS.md', 'edited\n']]);
  const changes = additionRun(tree, world, 'apps/mobile');
  const paths = changes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toStrictEqual(['apps/mobile/src/main.ts']);
});
