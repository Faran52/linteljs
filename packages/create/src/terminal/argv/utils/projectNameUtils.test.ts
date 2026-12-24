import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  isDirectoryName,
  isValidProjectDirName,
  isValidProjectName,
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

describe('isDirectoryName', () => {
  it.each([
    ['web-app', true],
    ['a'.repeat(214), true],
    ['a'.repeat(215), false],
    ['web_app', false],
    ['-workspace', false],
  ])('answers for %s: %s', (name, expected) => {
    const fits = isDirectoryName(name);

    expect(fits).toBe(expected);
  });
});

describe('isValidProjectDirName', () => {
  it('takes a kebab-case name', () => {
    const valid = isValidProjectDirName('web-app', 'site', []);

    expect(valid).toBe(true);
  });

  it.each([
    [
      'web_app',
      'site',
      [],
    ],
    [
      'a'.repeat(215),
      'site',
      [],
    ],
    [
      'site-workspace',
      '@scope/site',
      [],
    ],
    [
      'web',
      'site',
      ['web'],
    ],
  ])('refuses %s in %s', (name, workspaceName, taken) => {
    const valid = isValidProjectDirName(name, workspaceName, taken);

    expect(valid).toBe(false);
  });
});
