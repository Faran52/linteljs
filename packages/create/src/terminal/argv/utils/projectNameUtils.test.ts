import {
  describe,
  expect,
  it,
} from 'vitest';

import { isValidProjectDirName, isValidProjectName } from './projectNameUtils';

describe('isValidProjectName', () => {
  it.each([
    'app',
    '@scope/app',
    'a.b_c-d',
  ])('takes %s', (name) => {
    const valid = isValidProjectName(name);

    expect(valid).toBe(true);
  });

  it.each([
    'App',
    '.app',
    'node_modules',
    '@scope/favicon.ico',
    'a'.repeat(215),
  ])('refuses %s', (name) => {
    const valid = isValidProjectName(name);

    expect(valid).toBe(false);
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
