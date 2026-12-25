import { expect, it } from 'vitest';

import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
  type Share,
  stringRecordOf,
} from '@assemble/utils/shareUtils';

import { type TreeWrite } from '../../../../verify/constants';

import { type StandardFiles, standardManifestOf } from './manifestUtils';

const OURS: Share = {
  name: 'app',
  version: '0.0.0',
  private: true,
  type: 'module',
  main: 'expo-router/entry',
  types: './dist/index.d.ts',
  exports: { '.': './dist/index.js' },
  imports: { '#lib/*': './src/lib/*' },
  files: ['dist'],
  packageManager: 'npm@12.0.0',
  engines: { node: '>=22.18.0' },
  devEngines: { packageManager: { name: 'npm' } },
  trustedDependencies: ['sharp'],
  allowScripts: { sharp: true },
  scripts: {
    dev: 'vite',
    typecheck: 'tsc --noEmit',
  },
  dependencies: {
    i18next: '^27.0.0',
    vite: '^8.4.5',
  },
  devDependencies: {
    '@types/qs': '^6.15.1',
    'happy-dom': '^21.0.0',
    'typescript': '~6.0.3',
  },
};

const VITEST: TreeWrite = {
  path: 'vitest.config.ts',
  content: "environment: 'happy-dom'",
  source: 'shared',
};

const FILES: StandardFiles = {
  written: [VITEST],
  own: [],
  missing: [],
  named: [],
  imported: [],
  isMoved: () => {
    return true;
  },
  builds: {},
};

const manifestOf = (own: Share | null, files = FILES): Share | null => {
  const write: TreeWrite = {
    path: 'package.json',
    content: JSON.stringify(OURS),
    source: 'assemble/write/package-json',
  };
  const current = own === null ? null : JSON.stringify(own);
  const { content } = standardManifestOf(write, current, files);

  const text = textOf(content);

  return parsedAs(text, isShare);
};

it('lists what a file or a script needs, and nothing of the starter', () => {
  const manifest = manifestOf(null);

  expect(manifest).toStrictEqual({
    name: 'app',
    packageManager: 'npm@12.0.0',
    engines: { node: '>=22.18.0' },
    devEngines: { packageManager: { name: 'npm' } },
    trustedDependencies: ['sharp'],
    allowScripts: { sharp: true },
    scripts: {
      dev: 'vite',
      typecheck: 'tsc --noEmit',
    },
    dependencies: { vite: '^8.4.5' },
    devDependencies: {
      'happy-dom': '^21.0.0',
      'typescript': '~6.0.3',
    },
  });
});

it.each([
  [
    'drops the husky install of the project where Husky 9 goes in',
    true,
    'husky && node build.js',
  ],
  [
    'keeps it where the project keeps Husky 8, which needs it',
    false,
    'husky && husky install && node build.js',
  ],
])('%s', (_name, isMoved, prepare) => {
  const ours: TreeWrite = {
    path: 'package.json',
    content: JSON.stringify({
      scripts: { prepare: 'husky' },
      devDependencies: { husky: '^9.1.7' },
    }),
    source: 'assemble/write/package-json',
  };
  const own = JSON.stringify({
    scripts: { prepare: 'husky install && node build.js' },
    devDependencies: { husky: '^8.0.3' },
  });
  const { content } = standardManifestOf(ours, own, {
    ...FILES,
    isMoved: () => {
      return isMoved;
    },
  });
  const text = textOf(content);
  const manifest = parsedAs(text, isShare);

  expect(manifest).toHaveProperty('scripts', { prepare });
});

it('takes the scripts that change to build what they did, one of ours to its place', () => {
  const manifest = manifestOf({
    scripts: {
      'dev': 'tsc -b -w',
      'types:app': 'tsc -b',
    },
  }, {
    ...FILES,
    builds: {
      'dev': 'tsc -b app.json -w',
      'types:app': 'tsc -b app.json',
    },
  });

  expect(manifest).toMatchObject({
    scripts: {
      'dev': 'tsc -b app.json -w',
      'types:app': 'tsc -b app.json',
    },
  });
});

it('keeps what the source imports, in its own field', () => {
  const manifest = manifestOf({
    dependencies: {
      '@typescript-eslint/types': '^8.0.0',
      '@typescript-eslint/utils': '^8.0.0',
    },
    devDependencies: {
      '@typescript-eslint/parser': '^8.0.0',
      '@typescript-eslint/rule-tester': '^8.0.0',
    },
  }, {
    ...FILES,
    imported: ['@typescript-eslint/utils', '@typescript-eslint/rule-tester'],
  });
  const runtime = manifest?.['dependencies'];
  const development = manifest?.['devDependencies'];

  expect(runtime).toHaveProperty('@typescript-eslint/utils', '^8.0.0');
  expect(runtime).not.toHaveProperty('@typescript-eslint/types');
  expect(development).toHaveProperty('@typescript-eslint/rule-tester', '^8.0.0');
  expect(development).not.toHaveProperty('@typescript-eslint/parser');
});

it('leaves out a section nothing needs', () => {
  const manifest = manifestOf({ scripts: { dev: 'webpack' } });

  expect(manifest).not.toHaveProperty('dependencies');
});

it('keeps a package in the field the project lists it in', () => {
  const manifest = manifestOf({
    dependencies: { typescript: '~6.0.3' },
    devDependencies: { vite: '^8.4.5' },
  });

  expect(manifest).toMatchObject({
    dependencies: { typescript: '~6.0.3' },
    devDependencies: {
      'happy-dom': '^21.0.0',
      'vite': '^8.4.5',
    },
  });

  expect(manifest).not.toHaveProperty('devDependencies.typescript');
  expect(manifest).not.toHaveProperty('dependencies.vite');
});

it.each([
  [
    'one behind moves',
    'vite',
    '^7.0.0',
    '^8.4.5',
  ],
  [
    'one ahead stays',
    'vite',
    '^9.0.0',
    '^9.0.0',
  ],
  [
    'one that is no version stays',
    'vite',
    'workspace:*',
    'workspace:*',
  ],
  [
    'one past our ceiling comes back',
    'typescript',
    '~7.1.2',
    '~6.0.3',
  ],
  [
    'a tag, which may stand for any TypeScript, takes ours',
    'typescript',
    'latest',
    '~6.0.3',
  ],
  [
    'a tag of another package stays',
    'vite',
    'latest',
    'latest',
  ],
])('settles a version: %s', (_, name, held, range) => {
  const manifest = manifestOf({ devDependencies: { [name]: held } });

  expect(manifest).toHaveProperty(['devDependencies', name], range);
});

it.each([
  [
    'vite',
    '^7.0.0',
    '^7.0.0',
  ],
  [
    'vite',
    '^8.4.1',
    '^8.4.5',
  ],
  [
    'typescript',
    '~7.1.2',
    '~7.1.2',
  ],
  [
    'typescript',
    '^5.9.0',
    '^5.9.0',
  ],
  [
    'typescript',
    'latest',
    'latest',
  ],
])('leaves %s at %s to a user who has not agreed to move it', (name, held, range) => {
  const manifest = manifestOf({ devDependencies: { [name]: held } }, {
    ...FILES,
    isMoved: () => {
      return false;
    },
  });

  expect(manifest).toHaveProperty(['devDependencies', name], range);
});

it.each([
  [
    { vitest: '^4.0.0' },
    false,
    '^4.0.0',
  ],
  [
    {
      'vitest': '^4.0.0',
      '@vitest/coverage-v8': '4.0.5',
    },
    false,
    '4.0.5',
  ],
  [
    { vitest: '^4.0.0' },
    true,
    '^5.1.2',
  ],
  [
    { vitest: '^5.0.0' },
    false,
    '^5.1.2',
  ],
  [
    {},
    false,
    '^5.1.2',
  ],
])('adds the coverage that runs with the Vitest a project keeps: %j, %s', (held, isMoved, range) => {
  const write: TreeWrite = {
    path: 'package.json',
    content: '{ "devDependencies": { "@vitest/coverage-v8": "^5.1.2", "vitest": "^5.1.2" } }',
    source: 'assemble/write/package-json',
  };
  const current = JSON.stringify({ devDependencies: held });
  const { content } = standardManifestOf(write, current, {
    ...FILES,
    named: ['@vitest/coverage-v8', 'vitest'],
    isMoved: () => {
      return isMoved;
    },
  });
  const text = textOf(content);
  const manifest = parsedAs(text, isShare);

  expect(manifest).toHaveProperty(['devDependencies', '@vitest/coverage-v8'], range);
});

it.each<[string, string, string, string | undefined]>([
  [
    'jest-expo',
    'expo',
    '~57.0.34',
    '^57.0.0',
  ],
  [
    'jest-expo',
    'expo',
    '~59.1.0',
    '^59.0.0',
  ],
  [
    '@react-native/jest-preset',
    'react-native',
    '0.86.3',
    '0.86.3',
  ],
  [
    '@react-native/jest-preset',
    'react-native',
    '0.83.2',
    undefined,
  ],
  [
    '@angular/compiler',
    '@angular/core',
    '~21.1.0',
    '~21.1.0',
  ],
  [
    '@angular/build',
    '@angular/core',
    '~21.1.0',
    '^21.0.0',
  ],
  [
    '@angular/build',
    '@angular/core',
    '^17.3.0',
    'ours',
  ],
  [
    '@ngrx/signals',
    '@angular/core',
    '>=21.0.0',
    '^21.0.0',
  ],
  [
    '@react-router/dev',
    'react-router',
    '^7.9.0',
    '^7.9.0',
  ],
  [
    '@react-router/dev',
    'react-router',
    '^6.30.0',
    'ours',
  ],
  [
    'react-dom',
    'react',
    '18.2.0',
    '18.2.0',
  ],
  [
    '@angular/cli',
    '@angular/core',
    '~21.1.0',
    '^21.0.0',
  ],
  [
    '@angular/common',
    '@angular/core',
    '~21.1.0',
    '~21.1.0',
  ],
  [
    '@angular/compiler-cli',
    '@angular/core',
    '~21.1.0',
    '~21.1.0',
  ],
  [
    '@angular/platform-browser',
    '@angular/core',
    '~21.1.0',
    '~21.1.0',
  ],
  [
    '@angular/router',
    '@angular/core',
    '~21.1.0',
    '~21.1.0',
  ],
  [
    '@react-router/node',
    'react-router',
    '^7.9.0',
    '^7.9.0',
  ],
  [
    '@react-router/serve',
    'react-router',
    '^7.9.0',
    '^7.9.0',
  ],
  [
    '@types/react',
    'react',
    '18.2.0',
    '^18.0.0',
  ],
  [
    '@types/react-dom',
    'react',
    '18.2.0',
    '^18.0.0',
  ],
])('adds %s where the project keeps %s %s: %s', (name, lead, held, expected) => {
  const leads: Share = {
    'expo': '~58.1.5',
    'react-native': '0.88.2',
    '@angular/core': '^22.3.4',
    'react-router': '^8.5.5',
    'react': '^19.3.1',
  };
  const { [lead]: led = null } = leads;
  const write: TreeWrite = {
    path: 'package.json',
    content: JSON.stringify({
      dependencies: { [lead]: led },
      devDependencies: { [name]: 'ours' },
    }),
    source: 'assemble/write/package-json',
  };
  const current = JSON.stringify({ dependencies: { [lead]: held } });
  const { content } = standardManifestOf(write, current, {
    ...FILES,
    named: [name, lead],
    isMoved: () => {
      return false;
    },
  });
  const text = textOf(content);
  const manifest = parsedAs(text, isShare) ?? {};
  const added = stringRecordOf(manifest, 'devDependencies');

  expect(added[name]).toBe(expected);
});

it('moves what the project has of the packages released with one it moves, and adds none of them', () => {
  const write: TreeWrite = {
    path: 'package.json',
    content: JSON.stringify({
      dependencies: {
        '@angular/core': '^22.3.4',
        '@angular/forms': '^22.3.4',
        '@angular/router': '^22.3.4',
        'react': '^19.3.1',
        'react-dom': '^19.3.1',
      },
    }),
    source: 'assemble/write/package-json',
  };
  const current = JSON.stringify({
    dependencies: {
      '@angular/core': '^21.1.0',
      '@angular/forms': '^21.1.0',
      'react-dom': '^18.3.1',
    },
  });
  const { content } = standardManifestOf(write, current, {
    ...FILES,
    named: ['@angular/core'],
  });
  const text = textOf(content);
  const manifest = parsedAs(text, isShare) ?? {};

  expect(manifest['dependencies']).toStrictEqual({
    '@angular/core': '^22.3.4',
    '@angular/forms': '^22.3.4',
  });
});

it('adds ours where only the package it is released with moves', () => {
  const write: TreeWrite = {
    path: 'package.json',
    content: '{ "devDependencies": { "@vitest/coverage-v8": "^5.1.2", "vitest": "^5.1.2" } }',
    source: 'assemble/write/package-json',
  };
  const { content } = standardManifestOf(write, '{ "devDependencies": { "vitest": "^4.0.0" } }', {
    ...FILES,
    named: ['@vitest/coverage-v8', 'vitest'],
    isMoved: (name) => {
      return name === 'vitest';
    },
  });
  const text = textOf(content);
  const manifest = parsedAs(text, isShare);

  expect(manifest).toHaveProperty(['devDependencies', '@vitest/coverage-v8'], '^5.1.2');
});

it('keeps what the project\'s own config and scripts name', () => {
  const own: TreeWrite = {
    path: 'vitest.config.ts',
    content: "environment: 'jsdom'",
    source: 'shared',
  };
  const manifest = manifestOf({
    scripts: { format: 'prettier --write src' },
    devDependencies: {
      globals: '^16.0.0',
      jsdom: '^26.0.0',
      prettier: '^3.6.0',
    },
  }, {
    ...FILES,
    written: [],
    own: [own],
  });

  expect(manifest).toHaveProperty('devDependencies', {
    jsdom: '^26.0.0',
    prettier: '^3.6.0',
    typescript: '~6.0.3',
  });
});

it('keeps the project\'s own fields, and adds to the ones both hold', () => {
  const manifest = manifestOf({
    packageManager: 'npm@11.0.0',
    engines: { npm: '>=11' },
    devEngines: { runtime: { name: 'node' } },
    allowScripts: {
      esbuild: true,
      sharp: false,
    },
  });

  expect(manifest).toMatchObject({
    packageManager: 'npm@11.0.0',
    devEngines: {
      runtime: { name: 'node' },
      packageManager: { name: 'npm' },
    },
    allowScripts: {
      esbuild: true,
      sharp: false,
    },
    trustedDependencies: ['sharp'],
  });

  expect(manifest).toHaveProperty('engines', { npm: '>=11' });
});
