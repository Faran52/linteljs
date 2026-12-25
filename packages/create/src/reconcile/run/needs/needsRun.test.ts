import { expect, it } from 'vitest';

import { type TreeWrite } from '../../../verify/constants';

import {
  fileNeedsOf,
  needsRun,
  scriptNeedsOf,
} from './needsRun';

const writeOf = (path: string, content: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source: 'project',
  };

  return write;
};

it.each([
  [
    'an import of a config',
    'vite.config.ts',
    "import vue from '@vitejs/plugin-vue';",
    '@vitejs/plugin-vue',
  ],
  [
    'a path inside a package',
    'vitest.config.ts',
    "import { defineConfig } from 'vitest/config';",
    'vitest',
  ],
  [
    'a preset',
    'jest.config.js',
    "preset: 'jest-expo',",
    'jest-expo',
  ],
  [
    'a builder',
    'angular.json',
    '"builder": "@angular/build:application"',
    '@angular/build',
  ],
  [
    'a type root',
    'tsconfig.json',
    '"types": ["node"]',
    '@types/node',
  ],
  [
    'an import of a script',
    'scripts/checkBannedPatterns.ts',
    "import { parse } from 'typescript';",
    'typescript',
  ],
  [
    'a dynamic import',
    'src/typings/globals.d.ts',
    "type Query = import('qs').ParsedQs;",
    'qs',
  ],
  [
    'a git hook',
    '.husky/commit-msg',
    'commitlint --edit "$1"\n',
    '@commitlint/cli',
  ],
  [
    'a staged command',
    'lint-staged.config.js',
    "'*.css': ['stylelint --fix'],",
    'stylelint',
  ],
  [
    'a shared list of staged commands',
    'lint-staged.config.js',
    "import { files } from '@acme/staged/files';",
    '@acme/staged',
  ],
  [
    'a Nuxt module',
    'nuxt.config.ts',
    "modules: ['@nuxt/eslint'],",
    '@nuxt/eslint',
  ],
  [
    'the type of a React Router config',
    'react-router.config.ts',
    "import type { Config } from '@react-router/dev/config';",
    '@react-router/dev',
  ],
  [
    'a type root of the tooling',
    'tsconfig.linteljs.json',
    '"types": ["node"]',
    '@types/node',
  ],
  [
    'the build config of a library',
    'tsdown.config.ts',
    "import { defineConfig } from 'tsdown';",
    'tsdown',
  ],
  [
    'the ESLint config, for its layers',
    'eslint.config.ts',
    'await linteljs({});',
    'eslint-plugin-react-hooks',
  ],
])('reads %s', (_, path, content, name) => {
  const needed = needsRun([writeOf(path, content)], []);

  expect(needed).toContain(name);
});

it.each([
  [
    'an option of the ESLint config',
    'eslint.config.ts',
    "framework: 'react'",
  ],
  [
    'a pattern of a script',
    'scripts/checkBannedPatterns.ts',
    "name: 'react'",
  ],
  [
    'a type root outside tsconfig.json',
    'vite.config.ts',
    "name: 'types-react'",
  ],
])('leaves out %s', (_, path, content) => {
  const needed = needsRun([writeOf(path, content)], []);

  expect(needed).not.toContain('react');
  expect(needed).not.toContain('@types/types-react');
});

it('reads nothing in a document', () => {
  const needed = needsRun([writeOf('README.md', "import 'react';")], []);

  expect([...needed]).toStrictEqual([]);
});

it('reads the commands of the scripts, under the name of their package', () => {
  const needed = needsRun([], ['vitest run --coverage', 'next typegen && tsc --noEmit']);

  expect(needed).toContain('vitest');
  expect(needed).toContain('@vitest/coverage-v8');
  expect(needed).toContain('next');
  expect(needed).toContain('typescript');
});

it.each([
  ['commitlint --edit', '@commitlint/cli'],
  ['ng build', '@angular/cli'],
  ['paraglide-js compile', '@inlang/paraglide-js'],
  ['react-router typegen', '@react-router/dev'],
  ['svelte-kit sync', '@sveltejs/kit'],
  ['tsc --noEmit', 'typescript'],
  ['tsr generate', '@tanstack/router-cli'],
])('takes the script %s as a need of %s', (command, name) => {
  const needed = scriptNeedsOf(command);

  expect(needed).toContain(name);
});

it('splits a command line at every run of signs', () => {
  const needed = scriptNeedsOf('next typegen && tsc');

  expect([...needed]).toStrictEqual([
    'next',
    'typegen',
    'typescript',
  ]);
});

it.each([
  [
    'Astro with React islands',
    ['@astrojs/react'],
    ['react', 'react-dom'],
  ],
  [
    'Astro with Solid islands',
    ['@astrojs/solid-js'],
    ['@solidjs/web', 'solid-js'],
  ],
  [
    'Astro with Svelte islands',
    ['@astrojs/svelte'],
    ['svelte'],
  ],
  [
    'Astro with Vue islands',
    ['@astrojs/vue'],
    ['vue'],
  ],
  [
    'Astro',
    ['astro'],
    ['@astrojs/check'],
  ],
  [
    'an Astro lint',
    ['eslint-plugin-astro'],
    ['astro-eslint-parser'],
  ],
  [
    'a Svelte lint',
    ['eslint-plugin-svelte'],
    ['svelte-eslint-parser'],
  ],
  [
    'Nuxt',
    ['nuxt'],
    ['rolldown', 'vue-tsc'],
  ],
  [
    'the tests of Nuxt',
    ['@nuxt/test-utils'],
    ['happy-dom'],
  ],
  [
    'Solid on Vite',
    ['@solidjs/vite-plugin'],
    ['@solidjs/web', 'solid-js'],
  ],
  [
    'SvelteKit',
    ['@sveltejs/kit'],
    ['@sveltejs/vite-plugin-svelte'],
  ],
  [
    'React on Vite',
    ['@vitejs/plugin-react'],
    ['oxc-transform-react'],
  ],
  [
    'React in TypeScript',
    ['@types/react-dom'],
    ['@types/react'],
  ],
  [
    'StyleX',
    ['@stylexjs/unplugin'],
    ['unplugin'],
  ],
  [
    'Tailwind through PostCSS',
    ['@tailwindcss/postcss'],
    ['postcss'],
  ],
  [
    'the styles of markup',
    ['postcss-html'],
    ['postcss'],
  ],
  [
    'the order of styles',
    ['stylelint-config-recess-order'],
    ['stylelint-order'],
  ],
  [
    'the tests of React',
    ['@testing-library/react'],
    ['@testing-library/dom'],
  ],
  [
    'the tests of React Native',
    ['@testing-library/react-native'],
    ['test-renderer'],
  ],
  [
    'the tests of Expo',
    ['jest-expo'],
    ['@babel/runtime', '@react-native/jest-preset'],
  ],
  [
    'Vitest',
    ['vitest'],
    ['vite'],
  ],
])('installs what %s does not run without', (_, chosen, beside) => {
  const needed = needsRun([], [], chosen);

  expect([...needed]).toStrictEqual([...chosen, ...beside]);
});

it('adds what a package needs beside it, and what that needs', () => {
  const config = writeOf('vitest.config.ts', "import angular from '@analogjs/vite-plugin-angular';");
  const needed = needsRun([config], ['eslint .']);

  expect(needed).toContain('jiti');
  expect(needed).toContain('@angular/build');
  expect(needed).toContain('@angular/compiler-cli');
});

it('reads one file or one script alone, with what that needs beside it', () => {
  const config = writeOf('eslint.config.ts', "import vue from '@vitejs/plugin-vue';");
  const ofFile = fileNeedsOf(config);
  const ofScript = scriptNeedsOf('eslint --fix');

  expect(ofFile).toContain('@vitejs/plugin-vue');
  expect(ofFile).toContain('eslint-plugin-react-hooks');

  expect([...ofScript]).toStrictEqual([
    'eslint',
    '--fix',
    'jiti',
  ]);
});

it('takes what the user chose, with what that needs beside it', () => {
  const needed = needsRun([], [], ['react-router']);

  expect([...needed]).toStrictEqual([
    'react-router',
    'react',
    'react-dom',
  ]);
});

it('takes no package from a path that starts at the root', () => {
  const config = writeOf('vite.config.ts', "root: '/react/app'");
  const needed = needsRun([config], []);

  expect([...needed]).toStrictEqual([]);
});
