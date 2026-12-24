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

it('names what TypeScript 6 refuses once, with what to write', () => {
  const compiled = compiledOf({
    baseUrl: '.',
    module: 'CommonJS',
    moduleResolution: 'Node',
    esModuleInterop: true,
  });
  const refused = refusedOf(compiled);

  expect(refused).toStrictEqual([
    'tsconfig.json sets what TypeScript 6 reports as an error, so its build and typecheck fail until you change it:\n'
    + '    baseUrl: remove it, start each path in `paths` from the folder it named, such as `./src/*`, and give an '
    + 'import that started at it an entry there\n'
    + '    moduleResolution: write `bundler` where a bundler or Bun reads your imports, and for Node.js `nodenext` '
    + 'with `module: nodenext`',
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
    'refused already for Node.js',
    { module: 'Node16' },
    0,
  ],
])('names a call of a whole package TypeScript 6 %s', (_, options, expected) => {
  const compiled = compiledOf(options, "import * as express from 'express';\nexpress();");
  const refused = refusedOf(compiled);

  expect(refused).toHaveLength(expected);
});
