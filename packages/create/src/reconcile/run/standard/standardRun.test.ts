import { byName } from '@mocks/byName';
import { uniq } from 'es-toolkit';
import { expect, it } from 'vitest';

import { treeBuild } from '@assemble/build/tree/treeBuild';
import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { type LintConfig, type World } from '../../types';

import { standardRun } from './standardRun';

const treeOf = (...paths: string[]): Tree => {
  const writes = paths
    .map((path) => {
      const write: TreeWrite = {
        path,
        content: 'new\n',
        source: 'shells/vite-react/base',
      };

      return write;
    });
  const tree: Tree = {
    writes,
    projects: [],
  };

  return tree;
};

it('writes the tooling and the agent files, and no starter file', () => {
  const kept = [
    '.claude/rules/testing.md',
    '.husky/pre-commit',
    '.yarnrc.yml',
    'AGENTS.md',
    'CLAUDE.md',
    'bunfig.toml',
    'package.json',
    'plugins/linteljs/hooks/hooks.json',
    'react-router.config.ts',
    'src/config/linteljs.ts',
    'src/typings/customTypes.d.ts',
    'vite.config.ts',
  ];
  const tree = treeOf(
    ...kept,
    '__mocks__/setupTests.ts',
    'next.config.ts',
    'public/favicon.svg',
    'src/index.css',
    'src/main.tsx',
  );
  const changes = standardRun(tree, new Map(), []);
  const paths = changes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toStrictEqual(kept);
});

it('moves an ESLint config of another spelling aside for ours', () => {
  const found: LintConfig[] = [{
    path: 'eslint.config.js',
    text: 'old\n',
  }];
  const tree = treeOf('eslint.config.ts');
  const changes = standardRun(tree, new Map(), found);

  expect(changes).toStrictEqual([{
    kind: 'conflict',
    path: 'eslint.config.ts',
    content: 'new\n',
    needsApproval: true,
    replaces: 'eslint.config.js',
  }]);
});

it.each([
  ['conflict', '.husky/pre-commit'],
  ['conflict', '.husky/commit-msg'],
  ['conflict', 'scripts/checkBannedPatterns.ts'],
  ['conflict', 'src/config/linteljs.ts'],
  ['conflict', 'tsconfig.json'],
  ['update', 'linteljs.config.json'],
  ['update', 'plugins/linteljs/hooks/hooks.json'],
  ['update', '.cursor/rules/linteljs-testing.mdc'],
])('makes one %s of a %s that differs', (kind, path) => {
  const tree = treeOf(path);
  const world: World = new Map([[path, 'old\n']]);
  const changes = standardRun(tree, world, []);

  expect(changes).toStrictEqual([{
    kind,
    path,
    content: 'new\n',
    needsApproval: kind === 'conflict',
  }]);
});

it('replaces the checker unasked, with the lists the project filled', () => {
  const path = 'scripts/checkBannedPatterns.ts';

  const checkerOf = (skipped: string, rest: string): string => {
    return `const PROJECT_BANNED: BannedPattern[] = [];\nconst PROJECT_SKIPPED: string[] = [${skipped}];\n${rest}\n`;
  };

  const tree: Tree = {
    ...treeOf(path),
    writes: [{
      path,
      content: checkerOf('', 'new();'),
      source: 'project',
    }],
  };
  const current = checkerOf("'src/legacy.ts'", 'old();');
  const world: World = new Map([[path, current]]);
  const content = checkerOf("'src/legacy.ts'", 'new();');

  const changes = standardRun(tree, world, []);

  expect(changes).toStrictEqual([{
    kind: 'update',
    path,
    content,
    needsApproval: false,
  }]);
});

// A new tooling file is in STANDARD or here, so none is left out of --existing unseen.
const STARTER_ONLY = [
  'app.config.ts',
  'expo-env.d.ts',
  'manifest.json',
  'next.config.ts',
  'project.inlang/settings.json',
  'tsconfig.app.json',
];

const STARTER_FOLDER = /^(?:src|public|static|assets|__mocks__)\//u;

it('leaves out of every shell only the files a starter needs', async () => {
  const questions = await manifestReader();
  const targets = questions
    .filter(({ key }) => {
      return key === 'target';
    })
    .flatMap(({ values }) => {
      return Object.keys(values);
    });
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targets);
  const leftOut = targets
    .map(async (target) => {
      const plan = planResolve({
        directory: 'shop',
        projects: [{ answered: { target } }],
        host: {
          packageManager: 'pnpm',
          packageManagerVersion: '12.5.1',
          nodeVersion: '26.0.0',
        },
        install: false,
      }, questions, catalogOf);
      const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, '{}');
      const world: World = new Map();
      const written = standardRun(tree, world, [])
        .map(({ path }) => {
          return path;
        });

      return tree.writes
        .map(({ path }) => {
          return path;
        })
        .filter((path) => {
          return !written.includes(path) && !STARTER_FOLDER.test(path);
        });
    });
  const perTarget = await Promise.all(leftOut);
  const everyPath = perTarget.flat();
  const paths = uniq(everyPath).toSorted(byName);

  expect(paths).toStrictEqual(STARTER_ONLY);
});
