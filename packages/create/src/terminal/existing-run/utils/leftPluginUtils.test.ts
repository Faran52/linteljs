import { expect, it } from 'vitest';

import { type World } from '@reconcile/types';

import { type Tree } from '../../../verify/constants';

import { leftPluginNoticesOf } from './leftPluginUtils';

const TREE: Tree = {
  writes: [{
    path: 'package.json',
    content: JSON.stringify({ devDependencies: { 'eslint-plugin-vue': '^10.14.0' } }),
    source: 'assemble/write/package-json',
  }],
  projects: [],
};

const noticesOf = (devDependencies: Record<string, string>): string[] => {
  const manifest = JSON.stringify({ devDependencies });
  const world: World = new Map([['package.json', manifest]]);

  return leftPluginNoticesOf(world, TREE, []);
};

it('names what ESLint 10 and our lint config refuse, and what to do', () => {
  const notices = noticesOf({
    '@linteljs/eslint-config': '^2.0.0',
    '@typescript-eslint/utils': '~8.55.0',
    'eslint': '^10.17.0',
    'eslint-plugin-promise': '^6.6.0',
    'eslint-plugin-storybook': '^9.1.0',
  });

  expect(notices).toStrictEqual([`npm refuses to install these packages, which linteljs does not set up:
    eslint-plugin-storybook: ^9.1.0 (@linteljs/eslint-config 2 needs 10.0 or later)
    @typescript-eslint/utils: ~8.55.0 (eslint 10 needs 8.56 or later)
    eslint-plugin-promise: ^6.6.0 (eslint 10 needs 7.3 or later)
  Set a newer version in package.json, or take the package out if only your old lint config used it.`]);
});

it('names each other plugin with a release for ESLint 10, by the last version before it', () => {
  const notices = noticesOf({
    '@eslint-community/eslint-plugin-eslint-comments': '4.6.0',
    '@ngrx/eslint-plugin': '~21.0.1',
    'eslint': '^10.17.0',
    'eslint-plugin-compat': '6.1.0',
    'eslint-plugin-cypress': '~3.1.1',
    'eslint-plugin-jest-dom': '5.5.0',
    'eslint-plugin-jsdoc': '~62.6.1',
    'eslint-plugin-testing-library': '~7.15.4',
  });

  expect(notices).toStrictEqual([`npm refuses to install these packages, which linteljs does not set up:
    @eslint-community/eslint-plugin-eslint-comments: 4.6.0 (eslint 10 needs 4.7 or later)
    @ngrx/eslint-plugin: ~21.0.1 (eslint 10 needs 21.1 or later)
    eslint-plugin-compat: 6.1.0 (eslint 10 needs 6.2 or later)
    eslint-plugin-cypress: ~3.1.1 (eslint 10 needs 3.2 or later)
    eslint-plugin-jest-dom: 5.5.0 (eslint 10 needs 5.6 or later)
    eslint-plugin-jsdoc: ~62.6.1 (eslint 10 needs 62.7 or later)
    eslint-plugin-testing-library: ~7.15.4 (eslint 10 needs 7.16 or later)
  Set a newer version in package.json, or take the package out if only your old lint config used it.`]);
});

it.each([
  ['the first version of each other plugin that takes it', {
    '@eslint-community/eslint-plugin-eslint-comments': '4.7.0',
    '@ngrx/eslint-plugin': '21.1.0',
    'eslint': '^10.17.0',
    'eslint-plugin-compat': '6.2.0',
    'eslint-plugin-cypress': '3.2.0',
    'eslint-plugin-jest-dom': '5.6.0',
    'eslint-plugin-jsdoc': '62.7.0',
    'eslint-plugin-testing-library': '7.16.0',
  }],
  ['a range that reaches a version it takes', {
    'eslint': '^10.17.0',
    'eslint-plugin-promise': '^7.1.0',
  }],
  ['a version it takes', {
    'eslint': '^10.17.0',
    'eslint-plugin-promise': '7.3.0',
  }],
  ['one the setup lists', {
    'eslint': '^10.17.0',
    'eslint-plugin-vue': '^9.23.0',
  }],
  ['a project that keeps ESLint 9', {
    'eslint': '^9.39.0',
    'eslint-plugin-promise': '^6.6.0',
  }],
  ['a project without ESLint', { 'eslint-plugin-promise': '^6.6.0' }],
])('says nothing for %s', (_name, packages) => {
  const notices = noticesOf(packages);

  expect(notices).toStrictEqual([]);
});
