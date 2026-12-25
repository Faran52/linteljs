import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import {
  basesOf,
  isCommented,
  locatedAt,
  referencedOf,
  serializedTsconfig,
  tsconfigOf,
} from './tsconfigUtils';

const COMMENTED = `\uFEFF{
  // the app
  "include": ["src/**/*", "a//b",], /* the
  rest */
  "files": ["say \\"/* hi */\\"", "{a,b,}, [c,]",],
}
`;

it('writes a config as an editor would, with a line at its end', () => {
  const text = serializedTsconfig({ files: [] });

  expect(text).toBe('{\n  "files": []\n}\n');
});

it('reads comments and trailing commas as TypeScript does, and leaves a string alone', () => {
  const config = tsconfigOf(COMMENTED);

  expect(config).toStrictEqual({
    include: ['src/**/*', 'a//b'],
    files: ['say "/* hi */"', '{a,b,}, [c,]'],
  });
});

it.each([
  ['broken text', '{ "include": '],
  ['a list', '[]'],
])('reads no config from %s', (_, text) => {
  const config = tsconfigOf(text);

  expect(config).toBeNull();
});

it.each([
  [true, COMMENTED],
  [false, '{ "include": ["src/**/*"] }'],
  [false, '\uFEFF{}'],
  [false, '{ "include": ["\uFEFF"] }'],
])('answers %s for whether a config holds a comment', (expected, text) => {
  const answer = isCommented(text);

  expect(answer).toBe(expected);
});

it.each([
  [
    'a file, with or without its ending',
    './base',
    ['base.json'],
  ],
  [
    'a list, less a package and a path outside the project',
    [
      '@tsconfig/node24',
      '../shared.json',
      './base.json',
      5,
    ],
    ['base.json'],
  ],
  [
    'nothing',
    undefined,
    [],
  ],
])('follows extends to %s', (_, bases, expected) => {
  const config: Share = bases === undefined ? {} : { extends: bases };
  const paths = basesOf('tsconfig.json', config);

  expect(paths).toStrictEqual(expected);
});

it('follows references to a file or a folder, from the config that lists them', () => {
  const paths = referencedOf('app/tsconfig.json', {
    references: [
      { path: './tsconfig.app.json' },
      { path: '../lib' },
      { path: 'nested' },
      { path: 'tsconfig.node.json' },
      { path: '/lib' },
      { path: '../../out' },
      { prepend: true },
      { path: 5 },
      'odd',
    ],
  });
  const none = referencedOf('tsconfig.json', {});

  expect(paths).toStrictEqual([
    'app/tsconfig.app.json',
    'lib/tsconfig.json',
    'app/nested/tsconfig.json',
    'app/tsconfig.node.json',
  ]);

  expect(none).toStrictEqual([]);
});

it.each([
  [
    'a path of its own',
    '../src',
    'src',
  ],
  [
    'the config\'s own folder',
    '${configDir}/src',
    'app/src',
  ],
  [
    'that folder alone',
    '${configDir}',
    'app',
  ],
  [
    'that folder past the start',
    'lib/${configDir}/src',
    'config/lib/${configDir}/src',
  ],
])('locates what a base says: %s', (_, path, expected) => {
  const located = locatedAt('app/tsconfig.json', 'config/base.json', path);

  expect(located).toBe(expected);
});
