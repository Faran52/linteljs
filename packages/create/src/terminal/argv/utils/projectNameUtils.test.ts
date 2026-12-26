import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  folderClashOf,
  isValidProjectName,
  isWorkspaceProjectName,
} from './projectNameUtils';

describe('isValidProjectName', () => {
  it.each([
    'app',
    '@scope/app',
    'a.b_c-d',
    'a'.repeat(214),
  ])('takes %s', (name) => {
    const valid = isValidProjectName(name);

    expect(valid).toBe(true);
  });

  it.each([
    'App',
    '.app',
    'my app',
    'node_modules',
    '@scope/favicon.ico',
    'a'.repeat(215),
  ])('refuses %s', (name) => {
    const valid = isValidProjectName(name);

    expect(valid).toBe(false);
  });
});

describe('isWorkspaceProjectName', () => {
  it.each([
    'web-app',
    '@me/ui',
    '@me/site',
  ])('takes %s', (name) => {
    const valid = isWorkspaceProjectName(name, 'site');

    expect(valid).toBe(true);
  });

  it.each([
    ['web_app', 'site'],
    ['-workspace', 'site'],
    ['@me/web_app', 'site'],
    ['@Me/ui', 'site'],
    ['@me', 'site'],
    ['a'.repeat(215), 'site'],
    [`@me/${'a'.repeat(211)}`, 'site'],
    ['site-workspace', '@scope/site'],
    ['@scope/site-workspace', '@scope/site'],
  ])('refuses %s in %s', (name, workspaceName) => {
    const valid = isWorkspaceProjectName(name, workspaceName);

    expect(valid).toBe(false);
  });
});

describe('folderClashOf', () => {
  it.each([
    [
      '@b/ui',
      ['web', '@a/ui'],
      '@a/ui',
    ],
    [
      '@me/ui',
      ['ui'],
      'ui',
    ],
    [
      'ui',
      ['@me/ui'],
      '@me/ui',
    ],
    [
      'ui',
      ['ui-kit'],
      undefined,
    ],
  ])('finds for %s among %j: %s', (name, taken, expected) => {
    const clash = folderClashOf(name, taken);

    expect(clash).toBe(expected);
  });
});
