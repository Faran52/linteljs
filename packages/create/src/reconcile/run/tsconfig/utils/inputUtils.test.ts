import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import {
  configsOf as configsIn,
  isInput,
  isRootWide,
  isSolution,
  listAt,
  pathsAt,
} from './inputUtils';

const configsOf = (config: Share, base: Share = {}): ReadonlyMap<string, Share> => {
  const configs = new Map([
    ['tsconfig.json', config],
    ['config/base.json', base],
  ]);

  return configs;
};

it('reads the configs that can be read', () => {
  const configs = configsIn(new Map([['tsconfig.json', '{ "files": [] }'], ['broken.json', '{']]));
  const read = Object.fromEntries(configs);

  expect(read).toStrictEqual({ 'tsconfig.json': { files: [] } });
});

describe('isInput', () => {
  it.each<[string, Share, boolean]>([
    [
      'no list at all',
      {},
      true,
    ],
    [
      'a folder',
      { include: ['src'] },
      true,
    ],
    [
      'a folder and its globstar',
      { include: ['./src/**'] },
      true,
    ],
    [
      'the root',
      { include: ['.'] },
      true,
    ],
    [
      'a globstar over an ending',
      { include: ['**/*.ts'] },
      true,
    ],
    [
      'one letter',
      { include: ['src/lib/?.ts'] },
      true,
    ],
    [
      'a star in one folder',
      { include: ['src/*.ts'] },
      false,
    ],
    [
      'another ending',
      { include: ['**/*.tsx'] },
      false,
    ],
    [
      'a dot that is no wildcard',
      { include: ['src/lib/a?ts'] },
      true,
    ],
    [
      'a dot where the file has another letter',
      { include: ['src.lib'] },
      false,
    ],
    [
      'a name with a dot elsewhere',
      { include: ['src/lib/a.t'] },
      false,
    ],
    [
      'the file by name',
      { files: ['src/lib/a.ts'] },
      true,
    ],
    [
      'another file by name',
      { files: ['src/b.ts'] },
      false,
    ],
    [
      'an excluded folder',
      {
        include: ['src'],
        exclude: ['src/lib'],
      },
      false,
    ],
    [
      'a file named beside its exclusion',
      {
        files: ['src/lib/a.ts'],
        exclude: ['src'],
      },
      true,
    ],
    [
      'the config\'s own folder',
      { include: ['${configDir}/src'] },
      true,
    ],
  ])('reads %s', (_, config, expected) => {
    const answer = isInput(configsOf(config), 'tsconfig.json', 'src/lib/a.ts');

    expect(answer).toBe(expected);
  });
});

it('takes any one letter for a question mark, a rare one too', () => {
  const answer = isInput(configsOf({ include: ['src/?.ts'] }), 'tsconfig.json', 'src/\u{20BB7}.ts');

  expect(answer).toBe(true);
});

describe('pathsAt', () => {
  it('takes the nearest list, the last base first, relative to the project', () => {
    const configs = new Map<string, Share>([
      ['tsconfig.json', { extends: ['./first', './config/base'] }],
      ['first.json', { include: ['first'] }],
      ['config/base.json', { include: ['../src', 1] }],
    ]);
    const include = pathsAt(configs, 'tsconfig.json', 'include');

    expect(include).toStrictEqual(['src']);
  });

  it('reads the config\'s own folder at the start of a path alone', () => {
    const configs = configsOf({ include: ['${configDir}/src', 'lib/${configDir}/src'] });
    const include = pathsAt(configs, 'tsconfig.json', 'include');

    expect(include).toStrictEqual(['src', 'lib/${configDir}/src']);
  });

  it('reads that folder in a base as the one of the config that extends', () => {
    const configs = configsOf({ extends: './config/base.json' }, { include: ['${configDir}/src'] });
    const include = pathsAt(configs, 'tsconfig.json', 'include');

    expect(include).toStrictEqual(['src']);
  });

  it('takes the list of an earlier base where the last has none', () => {
    const configs = new Map<string, Share>([
      ['tsconfig.json', { extends: ['./first', './config/base'] }],
      ['first.json', { include: ['first'] }],
      ['config/base.json', {}],
    ]);
    const include = pathsAt(configs, 'tsconfig.json', 'include');

    expect(include).toStrictEqual(['first']);
  });

  it('ends where a config extends itself', () => {
    const configs = configsOf({ extends: './tsconfig.json' });
    const include = pathsAt(configs, 'tsconfig.json', 'include');

    expect(include).toBeUndefined();
  });
});

it('lists nothing where no config has the list', () => {
  const files = listAt(configsOf({}), 'tsconfig.json', 'files');

  expect(files).toStrictEqual([]);
});

it.each<[string, Share, boolean]>([
  [
    'every file',
    {},
    true,
  ],
  [
    'a wildcard at the root',
    { include: ['*.ts'] },
    true,
  ],
  [
    'a config by its name',
    { include: ['vite.config.ts'] },
    false,
  ],
])('tells whether a config takes any root config: %s', (_, config, expected) => {
  const answer = isRootWide(configsOf(config), 'tsconfig.json');

  expect(answer).toBe(expected);
});

it.each<[string, Share, boolean]>([
  [
    'references and no files',
    {
      files: [],
      references: [{ path: './a' }],
    },
    true,
  ],
  [
    'no files and nothing referenced',
    {
      files: [],
      references: [],
    },
    false,
  ],
  [
    'no files and no references',
    { files: [] },
    false,
  ],
  [
    'an include',
    {
      files: [],
      include: ['src'],
      references: [{ path: './a' }],
    },
    false,
  ],
  [
    'its own files',
    {
      files: ['a.ts'],
      references: [{ path: './a' }],
    },
    false,
  ],
  [
    'references alone',
    { references: [{ path: './a' }] },
    false,
  ],
])('tells a solution apart by %s', (_, config, expected) => {
  const answer = isSolution(config);

  expect(answer).toBe(expected);
});
