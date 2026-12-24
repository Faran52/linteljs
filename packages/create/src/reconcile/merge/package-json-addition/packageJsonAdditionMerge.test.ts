import { expect, it } from 'vitest';

import { packageJsonAdditionMerge } from './packageJsonAdditionMerge';

const textOf = (manifest: object): string => {
  return `${JSON.stringify(manifest, null, 2)}\n`;
};

const mergeOf = (world: object, tree: object): string => {
  const worldText = textOf(world);
  const treeText = textOf(tree);

  return packageJsonAdditionMerge(worldText, treeText, 'package.json');
};

it('adds the scripts, dependencies and fields the root lacks, and keeps every value it has', () => {
  const merged = mergeOf({
    name: 'shop-workspace',
    engines: { node: '>=24' },
    scripts: {
      lint: 'eslint . --cache',
      deploy: './deploy.sh',
    },
    devDependencies: {
      husky: '^8.0.0',
      prettier: '^3.0.0',
      jsdom: '^26.0.0',
    },
    linteljs: { mine: true },
  }, {
    name: 'other-workspace',
    private: true,
    engines: { node: '>=26' },
    scripts: {
      lint: 'eslint .',
      check: 'pnpm lint',
    },
    devDependencies: {
      eslint: '^10.0.0',
      husky: '^9.0.0',
    },
  });
  const expected = textOf({
    name: 'shop-workspace',
    engines: { node: '>=24' },
    scripts: {
      lint: 'eslint . --cache',
      deploy: './deploy.sh',
      check: 'pnpm lint',
    },
    devDependencies: {
      husky: '^8.0.0',
      prettier: '^3.0.0',
      jsdom: '^26.0.0',
      eslint: '^10.0.0',
    },
    linteljs: { mine: true },
    private: true,
  });

  expect(merged).toBe(expected);
});

it('adds no dependency the root keeps in its other field', () => {
  const merged = mergeOf({
    dependencies: { husky: '^8.0.0' },
    devDependencies: {},
  }, {
    devDependencies: {
      eslint: '^10.0.0',
      husky: '^9.0.0',
    },
  });
  const expected = textOf({
    dependencies: { husky: '^8.0.0' },
    devDependencies: { eslint: '^10.0.0' },
  });

  expect(merged).toBe(expected);
});

it('adds an override of a dependency the root has', () => {
  const merged = mergeOf({ devDependencies: { vite: '^8.0.0' } }, { overrides: { vite: '^8.1.0' } });
  const expected = textOf({
    devDependencies: { vite: '^8.0.0' },
    overrides: { vite: '^8.1.0' },
  });

  expect(merged).toBe(expected);
});

it('adds the catalog Bun reads beside the globs the root lists', () => {
  const merged = mergeOf({ workspaces: ['libs/*'] }, {
    workspaces: {
      packages: ['apps/*'],
      catalog: { vite: '^8.0.0' },
    },
  });
  const expected = textOf({
    workspaces: {
      packages: ['libs/*', 'apps/*'],
      catalog: { vite: '^8.0.0' },
    },
  });

  expect(merged).toBe(expected);
});

it('joins the workspace globs, the builds and the catalog, the version the root has winning', () => {
  const merged = mergeOf({
    workspaces: {
      packages: ['libs/*', 'apps/*'],
      catalog: { vite: '^7.0.0' },
    },
    trustedDependencies: ['old'],
  }, {
    workspaces: {
      packages: ['apps/*', 'packages/*'],
      catalog: {
        expo: '~58.0.0',
        vite: '^8.0.0',
      },
    },
    trustedDependencies: ['esbuild'],
  });
  const expected = textOf({
    workspaces: {
      packages: [
        'libs/*',
        'apps/*',
        'packages/*',
      ],
      catalog: {
        vite: '^7.0.0',
        expo: '~58.0.0',
      },
    },
    trustedDependencies: ['old', 'esbuild'],
  });

  expect(merged).toBe(expected);
});

it('keeps the engines the root names, adding none of its own', () => {
  const merged = mergeOf({ engines: { npm: '>=10' } }, { engines: { node: '>=26' } });
  const expected = textOf({ engines: { npm: '>=10' } });

  expect(merged).toBe(expected);
});

it('keeps the bytes of a root that lacks nothing', () => {
  const world = '{ "scripts": { "lint": "mine" }, "workspaces": ["apps/*"] }';
  const tree = textOf({
    scripts: { lint: 'eslint .' },
    workspaces: ['apps/*'],
  });
  const merged = packageJsonAdditionMerge(world, tree, 'package.json');

  expect(merged).toBe(world);
});

it('leaves a field of another shape as it is', () => {
  const world = {
    scripts: 'odd',
    workspaces: { catalog: 'odd' },
  };
  const merged = mergeOf(world, {
    scripts: { lint: 'eslint .' },
    workspaces: { catalog: { vite: '^8.0.0' } },
  });
  const expected = textOf(world);

  expect(merged).toBe(expected);
});
