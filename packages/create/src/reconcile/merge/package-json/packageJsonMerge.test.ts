import {
  describe,
  expect,
  it,
} from 'vitest';

import { packageJsonMerge } from './packageJsonMerge';

const textOf = (manifest: object): string => {
  return `${JSON.stringify(manifest, null, 2)}\n`;
};

const mergeOf = (world: string, tree: string): string => {
  return packageJsonMerge(world, tree, 'package.json');
};

describe('packageJsonMerge', () => {
  it('keeps the project fields in place and appends the Tree fields it lacks', () => {
    const merged = mergeOf(textOf({
      name: 'mine',
      description: 'd',
      type: 'commonjs',
    }), textOf({
      name: '{{name}}',
      type: 'module',
      private: true,
    }));
    const expected = textOf({
      name: 'mine',
      description: 'd',
      type: 'module',
      private: true,
    });

    expect(merged).toBe(expected);
  });

  it('joins the project entries with the Tree entries, the Tree winning a shared key', () => {
    const merged = mergeOf(textOf({
      scripts: {
        dev: 'vite',
        lint: 'old',
      },
      dependencies: { react: '^19.0.0' },
      devEngines: { runtime: { name: 'node' } },
      overrides: { a: '1' },
      resolutions: { b: '1' },
      allowScripts: { c: true },
    }), textOf({
      scripts: { lint: 'eslint .' },
      dependencies: { ky: '^1.0.0' },
      devEngines: { packageManager: { name: 'pnpm' } },
      overrides: { d: '2' },
      resolutions: { e: '2' },
      allowScripts: { f: true },
    }));
    const expected = textOf({
      scripts: {
        dev: 'vite',
        lint: 'eslint .',
      },
      dependencies: {
        react: '^19.0.0',
        ky: '^1.0.0',
      },
      devEngines: {
        runtime: { name: 'node' },
        packageManager: { name: 'pnpm' },
      },
      overrides: {
        a: '1',
        d: '2',
      },
      resolutions: {
        b: '1',
        e: '2',
      },
      allowScripts: {
        c: true,
        f: true,
      },
    });

    expect(merged).toBe(expected);
  });

  it('replaces the fields the Tree owns whole', () => {
    const merged = mergeOf(textOf({
      engines: {
        node: '>=18',
        yarn: '>=1',
      },
    }), textOf({ engines: { node: '>=26' } }));
    const expected = textOf({ engines: { node: '>=26' } });

    expect(merged).toBe(expected);
  });

  it('unites the workspace globs and the builds, the project entries first', () => {
    const merged = mergeOf(textOf({
      workspaces: ['libs/*', 'apps/*'],
      trustedDependencies: ['old'],
    }), textOf({
      workspaces: ['apps/*', 'packages/*'],
      trustedDependencies: ['esbuild'],
    }));
    const expected = textOf({
      workspaces: [
        'libs/*',
        'apps/*',
        'packages/*',
      ],
      trustedDependencies: ['old', 'esbuild'],
    });

    expect(merged).toBe(expected);
  });

  it('unites the catalog inside the workspaces Bun reads, the Tree winning a shared version', () => {
    const merged = mergeOf(textOf({
      workspaces: {
        packages: ['apps/*'],
        catalog: {
          dayjs: '^1.0.0',
          vite: '^7.0.0',
        },
      },
    }), textOf({
      workspaces: {
        packages: ['apps/*', 'packages/*'],
        catalog: {
          expo: '~58.0.0',
          vite: '^8.0.0',
        },
      },
    }));
    const expected = textOf({
      workspaces: {
        packages: ['apps/*', 'packages/*'],
        catalog: {
          dayjs: '^1.0.0',
          vite: '^8.0.0',
          expo: '~58.0.0',
        },
      },
    });

    expect(merged).toBe(expected);
  });

  it('keeps the project library fields over the Tree defaults', () => {
    const merged = mergeOf(textOf({
      version: '3.1.0',
      exports: { '.': './lib/index.js' },
    }), textOf({
      version: '0.0.0',
      types: './dist/index.d.ts',
      exports: { '.': './dist/index.js' },
      files: ['dist'],
    }));
    const expected = textOf({
      version: '3.1.0',
      exports: { '.': './lib/index.js' },
      types: './dist/index.d.ts',
      files: ['dist'],
    });

    expect(merged).toBe(expected);
  });

  it('drops the linteljs field and the superseded devDependencies', () => {
    const merged = mergeOf(textOf({
      linteljs: { target: 'react' },
      devDependencies: {
        prettier: '^3.0.0',
        jsdom: '^26.0.0',
        vite: '^7.0.0',
      },
    }), textOf({ devDependencies: { '@linteljs/eslint-config': '^2.0.0' } }));
    const expected = textOf({
      devDependencies: {
        'vite': '^7.0.0',
        '@linteljs/eslint-config': '^2.0.0',
      },
    });

    expect(merged).toBe(expected);
  });

  it('drops the superseded devDependencies when the Tree lists none', () => {
    const merged = mergeOf(textOf({ devDependencies: { globals: '^16.0.0' } }), textOf({ private: true }));
    const expected = textOf({
      devDependencies: {},
      private: true,
    });

    expect(merged).toBe(expected);
  });

  it('takes the Tree value where the project value is not an object', () => {
    const merged = mergeOf(textOf({ scripts: 'odd' }), textOf({ scripts: { lint: 'eslint .' } }));
    const expected = textOf({ scripts: { lint: 'eslint .' } });

    expect(merged).toBe(expected);
  });

  it('throws for a manifest that holds no object', () => {
    const run = (): string => {
      return mergeOf('[]\n', '{}\n');
    };

    expect(run).toThrow(new TypeError('package.json must hold an object'));
  });
});
