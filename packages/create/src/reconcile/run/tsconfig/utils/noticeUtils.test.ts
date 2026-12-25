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
  const notice = noticeOf('tsconfig.app.json', '{ "compilerOptions": {} }', {}, after, [], ['build'], kept);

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
  const notice = noticeOf('tsconfig.json', '{} // mine', {}, after, ['tests/a.ts'], ['build'], {});

  expect(notice).toBe('tsconfig.json keeps your build settings, and leaves out linteljs\'s own files; references '
    + 'tsconfig.linteljs.json, where ESLint finds linteljs\'s own files, tests/a.ts. The `tsc -b` in your build script '
    + 'stays as it is: where it builds tsconfig.json, it now checks linteljs\'s own files, tests/a.ts too, and a type '
    + 'error there stops it. Name the configs it should build. Its comments are in the .bak alone.');
});

it('names no build where none reads the root config as it is', () => {
  const after = { compilerOptions: { strict: true } };
  const notice = noticeOf('tsconfig.json', '{}', {}, after, [], [], {});

  expect(notice).toBe('tsconfig.json keeps your build settings, and gains strict.');
});
