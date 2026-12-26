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

  it('keeps the globs a project lists beside the catalog Bun reads', () => {
    const merged = mergeOf(textOf({ workspaces: ['libs/*'] }), textOf({
      workspaces: {
        packages: ['apps/*'],
        catalog: { vite: '^8.0.0' },
      },
    }));
    const expected = textOf({
      workspaces: {
        packages: ['libs/*', 'apps/*'],
        catalog: { vite: '^8.0.0' },
      },
    });

    expect(merged).toBe(expected);
  });

  it('keeps every library field the project has', () => {
    const own = textOf({
      name: 'mine',
      version: '3.1.0',
      types: './lib/index.d.ts',
      exports: { '.': './lib/index.js' },
      files: ['lib'],
    });
    const merged = mergeOf(own, textOf({
      name: 'ours',
      version: '0.0.0',
      types: './dist/index.d.ts',
      exports: { '.': './dist/index.js' },
      files: ['dist'],
    }));

    expect(merged).toBe(own);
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

  it('drops the superseded devDependencies, and keeps a field of any name', () => {
    const merged = mergeOf(textOf({
      linteljs: { target: 'react' },
      devDependencies: {
        '@eslint/js': '^9.0.0',
        'eslint-config-prettier': '^10.0.0',
        'eslint-plugin-prettier': '^5.0.0',
        'eslint-plugin-react-refresh': '^0.4.0',
        'globals': '^16.0.0',
        'jsdom': '^26.0.0',
        'oxlint': '^1.0.0',
        'prettier': '^3.0.0',
        'typescript-eslint': '^8.0.0',
        'vite': '^7.0.0',
        'vite-plugin-vue-devtools': '^8.0.0',
      },
    }), textOf({ devDependencies: { '@linteljs/eslint-config': '^2.0.0' } }));
    const expected = textOf({
      linteljs: { target: 'react' },
      devDependencies: {
        'vite': '^7.0.0',
        '@linteljs/eslint-config': '^2.0.0',
      },
    });

    expect(merged).toBe(expected);
  });

  it('drops an old lint config or plugin from either field, and no other package from dependencies', () => {
    const merged = mergeOf(textOf({
      dependencies: {
        'eslint-config-next': '^15.5.0',
        'eslint-plugin-import': '^2.32.0',
        'jsdom': '^26.0.0',
      },
      devDependencies: {
        '@vue/eslint-config-typescript': '^13.0.0',
        'eslint-plugin-promise': '^7.3.0',
        'eslint-plugin-react': '^7.37.5',
        'vite': '^7.0.0',
      },
    }), textOf({ private: true }));
    const expected = textOf({
      dependencies: { jsdom: '^26.0.0' },
      devDependencies: {
        'eslint-plugin-promise': '^7.3.0',
        'vite': '^7.0.0',
      },
      private: true,
    });

    expect(merged).toBe(expected);
  });

  it.each<[string, readonly string[]]>([
    ['Airbnb', [
      'eslint-config-airbnb',
      'eslint-config-airbnb-base',
      'eslint-config-airbnb-typescript',
      'eslint-config-airbnb-typescript-prettier',
      'eslint-plugin-jsx-a11y',
    ]],
    ['Standard', [
      'eslint-config-semistandard',
      'eslint-config-standard',
      'eslint-config-standard-jsx',
      'eslint-config-standard-react',
      'eslint-config-standard-with-typescript',
    ]],
    ['Vue', [
      '@vue/eslint-config-airbnb',
      '@vue/eslint-config-airbnb-with-typescript',
      '@vue/eslint-config-standard',
      '@vue/eslint-config-standard-with-typescript',
      'eslint-plugin-vitest',
    ]],
    ['Nuxt', [
      '@nuxt/eslint-config',
      '@nuxtjs/eslint-config',
      '@nuxtjs/eslint-config-typescript',
    ]],
    ['React', [
      '@remix-run/eslint-config',
      'eslint-config-preact',
      'eslint-config-react-app',
      'eslint-plugin-flowtype',
    ]],
    ['React Native', [
      '@react-native/eslint-config',
      'eslint-config-expo',
      'eslint-plugin-ft-flow',
      'eslint-plugin-react-native',
      'eslint-plugin-react-native-a11y',
    ]],
    ['Rush or Shopify', [
      '@rushstack/eslint-config',
      '@rushstack/eslint-plugin',
      '@shopify/eslint-plugin',
    ]],
    ['RxJS', [
      'eslint-plugin-deprecation',
      'eslint-plugin-etc',
      'eslint-plugin-rxjs',
      'eslint-plugin-rxjs-angular',
    ]],
    ['strict TypeScript', [
      'eslint-config-canonical',
      'eslint-config-hardcore',
      'eslint-config-wesbos',
      'eslint-plugin-sonarjs',
      'eslint-plugin-typescript-sort-keys',
      'eslint-plugin-unused-imports',
    ]],
  ])('drops the lint packages of a %s project that ESLint 10 or ours leaves no place for', (_, names) => {
    const entries = names
      .map((name) => {
        const entry: [string, string] = [name, '^1.0.0'];

        return entry;
      });
    const merged = mergeOf(textOf({
      dependencies: {
        ...Object.fromEntries(entries),
        ky: '^1.0.0',
      },
    }), textOf({ private: true }));
    const expected = textOf({
      dependencies: { ky: '^1.0.0' },
      private: true,
    });

    expect(merged).toBe(expected);
  });

  it('drops what the lint config brings itself, but for a package of its scopes the Tree lists', () => {
    const merged = mergeOf(textOf({
      dependencies: {
        '@typescript-eslint/scope-manager': '^8.0.0',
        '@typescript-eslint/utils': '^8.0.0',
      },
      devDependencies: {
        '@angular-eslint/builder': '^22.0.0',
        '@typescript-eslint/parser': '^7.0.0',
        '@typescript-eslint/rule-tester': '^8.0.0',
        'eslint-plugin-import-x': '^4.0.0',
      },
    }), textOf({
      dependencies: { '@typescript-eslint/utils': '^8.0.0' },
      devDependencies: { '@typescript-eslint/rule-tester': '^8.0.0' },
    }));
    const expected = textOf({
      dependencies: { '@typescript-eslint/utils': '^8.0.0' },
      devDependencies: { '@typescript-eslint/rule-tester': '^8.0.0' },
    });

    expect(merged).toBe(expected);
  });

  it('keeps a superseded devDependency the Tree lists, in its place', () => {
    const world = '{ "devDependencies": { "jsdom": "^27.0.0", "vite": "^8.0.0" } }';
    const tree = '{ "devDependencies": { "vite": "^8.0.0", "jsdom": "^27.0.0" } }';
    const merged = packageJsonMerge(world, tree, 'package.json');

    expect(merged).toBe(`{
  "devDependencies": {
    "jsdom": "^27.0.0",
    "vite": "^8.0.0"
  }
}
`);
  });

  it('keeps a lint package the Tree lists in dependencies, in its place', () => {
    const own = textOf({
      dependencies: {
        '@typescript-eslint/utils': '^8.0.0',
        'ky': '^1.0.0',
      },
    });
    const merged = mergeOf(own, textOf({ dependencies: { '@typescript-eslint/utils': '^8.0.0' } }));

    expect(merged).toBe(own);
  });

  it('drops the superseded devDependencies when the Tree lists none', () => {
    const merged = mergeOf(textOf({ devDependencies: { globals: '^16.0.0' } }), textOf({ private: true }));
    const expected = textOf({
      devDependencies: {},
      private: true,
    });

    expect(merged).toBe(expected);
  });

  it.each(['dependencies', 'devDependencies'])('has every copy of TypeScript take the one in %s', (field) => {
    const merged = mergeOf(textOf({
      dependencies: { typescript: '~5.9.3' },
      devDependencies: { typescript: '~5.9.3' },
    }), textOf({ [field]: { typescript: '~6.0.3' } }));
    const expected = textOf({
      dependencies: { typescript: '~6.0.3' },
      devDependencies: { typescript: '~6.0.3' },
    });

    expect(merged).toBe(expected);
  });

  it('adds no TypeScript to a field that lists none', () => {
    const merged = mergeOf(textOf({ dependencies: { ky: '^1.0.0' } }), textOf({
      devDependencies: { typescript: '~6.0.3' },
    }));
    const expected = textOf({
      dependencies: { ky: '^1.0.0' },
      devDependencies: { typescript: '~6.0.3' },
    });

    expect(merged).toBe(expected);
  });

  it('keeps the TypeScript of a project where the Tree lists none', () => {
    const own = textOf({ devDependencies: { typescript: '~6.0.3' } });
    const merged = mergeOf(own, textOf({ devDependencies: {} }));

    expect(merged).toBe(own);
  });

  it('takes the Tree value where the project value has another shape', () => {
    const ours = textOf({
      scripts: { lint: 'eslint .' },
      workspaces: { catalog: { vite: '^8.0.0' } },
    });
    const merged = mergeOf(textOf({
      scripts: 'odd',
      workspaces: { catalog: ['odd'] },
    }), ours);

    expect(merged).toBe(ours);
  });

  it('throws for a manifest that holds no object', () => {
    const run = (): string => {
      return mergeOf('[]\n', '{}\n');
    };

    expect(run).toThrow(new TypeError('package.json must hold an object'));
  });
});
