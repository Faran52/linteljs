import { byName } from '@mocks/byName';
import { shippedTree } from '@mocks/shippedTree';
import { difference, uniq } from 'es-toolkit';
import { expect, it } from 'vitest';

import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import { isShare } from '@assemble/utils/shareUtils';
import { manifestReader } from '@choices/read/manifest/manifestReader';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { type LintConfig, type World } from '../../types';

import { standardRun } from './standardRun';

const moveAll = (): boolean => {
  return true;
};

const treeOf = (...paths: string[]): Tree => {
  const writes = paths
    .map((path) => {
      const write: TreeWrite = {
        path,
        content: path === 'package.json' ? '{}\n' : 'new\n',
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
    'src/typings/customTypes.d.ts',
    'vite.config.ts',
  ];
  const tree = treeOf(
    ...kept,
    '__mocks__/setupTests.ts',
    'next.config.ts',
    'public/favicon.svg',
    'src/config/linteljs.ts',
    'src/index.css',
    'src/main.tsx',
  );
  const changes = standardRun(tree, new Map(), [], {}, moveAll, {}, []);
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
  const changes = standardRun(tree, new Map(), found, {}, moveAll, {}, []);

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
  const changes = standardRun(tree, world, [], {}, moveAll, {}, []);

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

  const changes = standardRun(tree, world, [], {}, moveAll, {}, []);

  expect(changes).toStrictEqual([{
    kind: 'update',
    path,
    content,
    needsApproval: false,
  }]);
});

it('packs with tsdown only where the project has no build of its own', () => {
  const tree: Tree = {
    ...treeOf('tsdown.config.ts'),
    projects: [],
  };

  const pathsWith = (manifest: string): string[] => {
    const world: World = new Map([['package.json', manifest]]);

    return standardRun(tree, world, [], {}, moveAll, {}, [])
      .map(({ path }) => {
        return path;
      });
  };

  const own = pathsWith('{ "scripts": { "build": "tsc -p ." } }');
  const ours = pathsWith('{ "scripts": { "build": "tsdown --minify" } }');

  expect(own).toStrictEqual([]);
  expect(ours).toStrictEqual(['tsdown.config.ts']);
});

it('leaves a package in the field the project lists it in', () => {
  const tree: Tree = {
    writes: [
      {
        path: 'package.json',
        content: JSON.stringify({
          scripts: { check: 'eslint .' },
          devDependencies: { eslint: '^10.0.0' },
        }),
        source: 'assemble/write/package-json',
      },
    ],
    projects: [],
  };
  const current = JSON.stringify({ dependencies: { eslint: '^10.0.0' } });
  const [change] = standardRun(tree, new Map([['package.json', current]]), [], {}, moveAll, {}, []);
  const text = change?.kind === 'update' ? textOf(change.content) : '';
  const manifest: unknown = JSON.parse(text);

  expect(manifest).toStrictEqual({
    scripts: { check: 'eslint .' },
    dependencies: { eslint: '^10.0.0' },
  });
});

it('adds what the written test config and the setup it names import, not what a kept one would', () => {
  const setup = '__mocks__/setupTests.ts';
  const config = `environment: 'happy-dom', setupFiles: ['./${setup}']`;
  const writes = [
    ['package.json', '{ "devDependencies": { "happy-dom": "^21.0.0", "msw": "^3.0.0", "qs": "^6.0.0" } }'],
    ['vitest.config.ts', config],
    [setup, "import { setupServer } from 'msw/node';"],
    ['src/main.ts', "import qs from 'qs';"],
  ] satisfies [string, string][];
  const tree: Tree = {
    writes: writes
      .map(([path, content]) => {
        const write: TreeWrite = {
          path,
          content,
          source: 'shared',
        };

        return write;
      }),
    projects: [],
  };

  const manifestIn = (world: World): string | undefined => {
    const change = standardRun(tree, world, [], {}, moveAll, {}, [])
      .find(({ path }) => {
        return path === 'package.json';
      });

    return change?.kind === 'create' ? textOf(change.content) : undefined;
  };

  const written = manifestIn(new Map());
  const kept = manifestIn(new Map([['vitest.config.ts', 'mine\n']]));

  const unchanged = manifestIn(new Map([['vitest.config.ts', config]]));

  expect(unchanged).toBe(written);
  expect(written).toContain('"happy-dom"');
  expect(written).toContain('"msw"');
  expect(written).not.toContain('"qs"');
  expect(kept).toBe('{}\n');
});

it('keeps the packages a config of the project that stays names, and not those of one it replaces', () => {
  const tree: Tree = {
    writes: [
      {
        path: 'package.json',
        content: '{ "devDependencies": { "@linteljs/eslint-config": "^2.0.0" } }',
        source: 'assemble/write/package-json',
      },
      ...treeOf('eslint.config.ts', 'vitest.config.ts').writes,
    ],
    projects: [],
  };
  const manifest = '{ "devDependencies": { "globals": "^16.0.0", "jsdom": "^26.0.0" } }';
  const world: World = new Map([
    ['package.json', manifest],
    ['eslint.config.ts', "import globals from 'globals';"],
    ['vitest.config.ts', "environment: 'jsdom'"],
  ]);
  const changes = standardRun(tree, world, [], {}, moveAll, {}, []);

  expect(changes).toContainEqual({
    kind: 'update',
    path: 'package.json',
    content: '{\n  "devDependencies": {\n    "jsdom": "^26.0.0"\n  }\n}\n',
    needsApproval: false,
  });
});

it.each([
  [{}, 'svelte-kit sync'],
  [{ 'project.inlang/settings.json': '{}' }, 'paraglide-js compile --project ./project.inlang && svelte-kit sync'],
])('offers a script only the starter files the project has: %j', (own, prepare) => {
  const tree: Tree = {
    writes: [
      {
        path: 'package.json',
        content: JSON.stringify({
          scripts: { prepare: 'paraglide-js compile --project ./project.inlang && svelte-kit sync' },
        }),
        source: 'assemble/write/package-json',
      },
      ...treeOf('project.inlang/settings.json').writes,
    ],
    projects: [],
  };
  const world: World = new Map(Object.entries(own));
  const changes = standardRun(tree, world, [], {}, moveAll, {}, []);

  expect(changes).toStrictEqual([{
    kind: 'create',
    path: 'package.json',
    content: `{\n  "scripts": {\n    "prepare": "${prepare}"\n  }\n}\n`,
    needsApproval: false,
  }]);
});

it.each([
  'config/tsconfig.json',
  'e2e/tsconfig.json',
  'src/worker/tsconfig.json',
])('writes the %s of the project that its TypeScript run changes', (path) => {
  const tree: Tree = {
    writes: [{
      path,
      content: 'new\n',
      source: 'reconcile/run/tsconfig',
    }],
    projects: [],
  };
  const world: World = new Map([[path, 'old\n']]);
  const changes = standardRun(tree, world, [], {}, moveAll, {}, []);

  expect(changes).toStrictEqual([{
    kind: 'conflict',
    path,
    content: 'new\n',
    needsApproval: true,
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

const treesOf = async (): Promise<Tree[]> => {
  const questions = await manifestReader();
  const trees = questions
    .filter(({ key }) => {
      return key === 'target';
    })
    .flatMap(({ values }) => {
      return Object.keys(values);
    })
    .map(shippedTree);

  return await Promise.all(trees);
};

it('leaves out of every shell only the files a starter needs', async () => {
  const trees = await treesOf();
  const leftOut = trees
    .flatMap((tree) => {
      const world: World = new Map();
      const written = standardRun(tree, world, [], {}, moveAll, {}, [])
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
  const paths = uniq(leftOut).toSorted(byName);

  expect(paths).toStrictEqual(STARTER_ONLY);
});

const packagesIn = (files: readonly Pick<TreeWrite, 'path' | 'content'>[]): string[] => {
  const manifest = files
    .find(({ path }) => {
      return path === 'package.json';
    });
  const text = manifest === undefined ? '' : textOf(manifest.content);
  const parsed = parsedAs(text, isShare) ?? {};
  const { dependencies, devDependencies } = parsed;

  return Object.keys({
    ...(isShare(dependencies) ? dependencies : {}),
    ...(isShare(devDependencies) ? devDependencies : {}),
  });
};

// A new package is needed by a file or a script --existing writes, or listed here, so none is left out unseen.
const STARTER_PACKAGES = [
  '@angular/common',
  '@angular/forms',
  '@angular/platform-browser',
  '@angular/router',
  '@inlang/plugin-message-format',
  '@react-native-async-storage/async-storage',
  '@react-native/metro-config',
  '@solid-primitives/i18n',
  '@solidjs/testing-library',
  '@testing-library/dom',
  '@testing-library/react',
  '@testing-library/react-native',
  '@testing-library/svelte',
  '@types/qs',
  '@types/react',
  '@types/react-dom',
  '@vue/test-utils',
  'es-toolkit',
  'expo-constants',
  'expo-linking',
  'expo-localization',
  'expo-router',
  'expo-splash-screen',
  'expo-status-bar',
  'i18next',
  'nanostores',
  'next-intl',
  'qs',
  'react',
  'react-dom',
  'react-i18next',
  'react-native',
  'react-native-gesture-handler',
  'react-native-reanimated',
  'react-native-safe-area-context',
  'react-native-screens',
  'react-native-web',
  'react-native-worklets',
  'rxjs',
  'test-renderer',
  'vue-i18n',
  'vue-router',
];

it('leaves out of every shell only the packages a starter needs', async () => {
  const trees = await treesOf();
  const leftOut = trees
    .flatMap((tree) => {
      const world: World = new Map();
      const changes = standardRun(tree, world, [], {}, moveAll, {}, [])
        .filter((change) => {
          return change.kind !== 'remove';
        });
      const offered = packagesIn(tree.writes);
      const added = packagesIn(changes);

      return difference(offered, added);
    });
  const packages = uniq(leftOut).toSorted(byName);

  expect(packages).toStrictEqual(STARTER_PACKAGES);
});
