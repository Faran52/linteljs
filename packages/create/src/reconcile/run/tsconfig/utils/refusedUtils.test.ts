import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { type Compiled } from '../../../types';

import { refusedOf } from './refusedUtils';

const compiledOf = (options: Share, source = '', isWhole = true): Compiled => {
  const compiled: Compiled = {
    configs: new Map([
      ['tsconfig.json', {
        text: '',
        config: { extends: './gone.json' },
        options,
        isWhole,
      }],
      ['tsconfig.build.json', {
        text: '',
        config: { extends: './tsconfig.json' },
        options,
        isWhole: true,
      }],
    ]),
    sources: new Map([['src/a.ts', source]]),
    hasTypes: false,
  };

  return compiled;
};

it('names what TypeScript 7 drops once, with what to write', () => {
  const compiled = compiledOf({
    baseUrl: '.',
    module: 'CommonJS',
    moduleResolution: 'Node',
    esModuleInterop: true,
  });
  const refused = refusedOf(compiled);

  expect(refused).toStrictEqual([
    'tsconfig.json sets what TypeScript 7 drops, and 6 takes only with "ignoreDeprecations": "6.0". Change it before '
    + 'you move to 7:\n'
    + '    baseUrl: remove it, start each path in `paths` from the folder it named, such as `./src/*`, and give an '
    + 'import that started at it an entry there\n'
    + '    moduleResolution: write `bundler` where a bundler or Bun reads your imports, and for Node.js `nodenext` '
    + 'with `module: nodenext`',
  ]);
});

it('says that what 6 has dropped already fails', () => {
  const compiled = compiledOf({
    target: 'ES3',
    esModuleInterop: true,
    out: 'a.js',
    keyofStringsOnly: false,
  });
  const refused = refusedOf(compiled);

  expect(refused).toStrictEqual([
    'tsconfig.json sets what TypeScript 6 no longer takes, so its build and typecheck fail until you change it:\n'
    + '    out: remove it and have a bundler write the one file\n'
    + '    target: write `es2015` or later, and have a bundler write ES5 where you ship it',
  ]);
});

it('says what to add where a base could not be read', () => {
  const compiled = compiledOf({}, '', false);
  const refused = refusedOf(compiled);

  expect(refused).toHaveLength(1);
  expect(refused[0]).toMatch(/^tsconfig\.json extends a config this run could not read/u);
});

it.each<[string, Share, number]>([
  [
    'refuses',
    { module: 'commonjs' },
    1,
  ],
  [
    'refused already',
    { esModuleInterop: true },
    0,
  ],
  [
    'takes with the interop off, and names that option alone',
    { esModuleInterop: false },
    1,
  ],
  [
    'refused already for Node.js',
    { module: 'Node16' },
    0,
  ],
])('names a call of a whole package TypeScript 6 %s', (_, options, expected) => {
  const compiled = compiledOf(options, "import * as express from 'express';\nexpress();");
  const refused = refusedOf(compiled);

  expect(refused).toHaveLength(expected);
});
