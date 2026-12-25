import { expect, it } from 'vitest';

import { noticeOf } from './noticeUtils';

it('names each option a config gains, and what TypeScript 5 took by itself', () => {
  const kept = {
    target: 'es2015',
    types: ['*'],
  };
  const after = {
    compilerOptions: {
      ...kept,
      ignoreDeprecations: '6.0',
    },
  };
  const beside = {
    covered: [],
    scripts: ['build'],
  };
  const notice = noticeOf('tsconfig.app.json', '{ "compilerOptions": {} }', {}, after, beside, kept);

  expect(notice).toBe('tsconfig.app.json keeps your build settings, and gains target, types, ignoreDeprecations. '
    + 'TypeScript 5 took these by itself and 6 does not, so it now sets them: target "es2015", types ["*"]. It took '
    + 'ES5 as the target, and es2015 is the oldest 6 takes. `ignoreDeprecations` has TypeScript 6 take the options it '
    + 'deprecates, and 7 will not.');
});

it('names what a root config links and leaves out, the build that reads it and the comments it lost', () => {
  const after = {
    exclude: ['scripts'],
    references: [{ path: './tsconfig.linteljs.json' }],
  };
  const beside = {
    covered: ['tests/a.ts'],
    scripts: ['build'],
  };
  const notice = noticeOf('tsconfig.json', '{} // mine', {}, after, beside, {});

  expect(notice).toBe('tsconfig.json keeps your build settings, and leaves out linteljs\'s own files; references '
    + 'tsconfig.linteljs.json, where ESLint finds linteljs\'s own files, tests/a.ts. The `tsc -b` in your build script '
    + 'stays as it is: where it builds tsconfig.json, it now checks linteljs\'s own files, tests/a.ts too, and a type '
    + 'error there stops it. Name the configs it should build. Its comments are in the .bak alone.');
});

it('names no build where none reads the root config as it is', () => {
  const after = { compilerOptions: { strict: true } };
  const notice = noticeOf('tsconfig.json', '{}', {}, after, { covered: [], scripts: [] }, {});

  expect(notice).toBe('tsconfig.json keeps your build settings, and gains strict.');
});

it('names every build that reads the root config, and no list that stays', () => {
  const before = { exclude: ['demo'] };
  const after = {
    ...before,
    compilerOptions: { strict: true },
  };
  const notice = noticeOf('tsconfig.json', '{}', before, after, { covered: [], scripts: ['build', 'dev'] }, {});

  expect(notice).toContain('and gains strict. The `tsc -b` in your build, dev script stays');
});

it('says nothing of the config of our files where the run adds none', () => {
  const after = {
    compilerOptions: { types: ['*'] },
    references: [{ path: './core' }],
  };
  const notice = noticeOf('tsconfig.json', '{}', {}, after, null, {});

  expect(notice).toBe('tsconfig.json keeps your build settings, and gains types.');
});
