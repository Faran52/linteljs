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
  [
    'a document',
    'README.md',
    "import 'react';",
  ],
])('leaves out %s', (_, path, content) => {
  const needed = needsRun([writeOf(path, content)], []);

  expect(needed).not.toContain('react');
  expect(needed).not.toContain('@types/types-react');
});

it('reads the commands of the scripts, under the name of their package', () => {
  const needed = needsRun([], ['vitest run --coverage', 'next typegen && tsc --noEmit']);

  expect(needed).toContain('vitest');
  expect(needed).toContain('@vitest/coverage-v8');
  expect(needed).toContain('next');
  expect(needed).toContain('typescript');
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
