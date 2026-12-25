import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { outsideOf } from './outsideUtils';

const outsideIn = (
  tracked: string[],
  listed: string[] | null = ['src/index.ts'],
  config: Share = { include: ['src'] },
): string[] => {
  return outsideOf({
    configs: new Map([['tsconfig.json', config]]),
    holders: ['tsconfig.json'],
    listed,
    tracked: ['src/index.ts', ...tracked],
    written: [],
    isOurs: (path) => {
      return path === 'scripts/check.ts';
    },
  });
};

describe('a root config with files of its own', () => {
  it.each<[string, string[], string[]]>([
    [
      'a folder it leaves out, by its highest name',
      ['tests/a.ts', 'tests/deep/b.tsx'],
      ['tests/**/*'],
    ],
    [
      'two folders, by their names',
      ['tests/a.ts', 'e2e/a.ts'],
      ['e2e/**/*', 'tests/**/*'],
    ],
    [
      'a file at the root',
      ['seed.mts'],
      ['seed.mts'],
    ],
    [
      'a file it leaves out beside one it reads',
      ['src/index.test.ts'],
      ['src/index.test.ts'],
    ],
    [
      'a file beside one of ours',
      ['scripts/seed.ts', 'scripts/check.ts'],
      ['scripts/seed.ts'],
    ],
    [
      'a folder whose name starts with a dot',
      ['.storybook/main.ts'],
      ['.storybook/**/*'],
    ],
    [
      'a dotted folder in one it names',
      ['tests/.setup/a.ts', 'tests/b.ts'],
      ['tests/.setup/**/*', 'tests/**/*'],
    ],
    [
      'a dotted file, which no wildcard takes in',
      ['tests/.seed.ts'],
      ['tests/.seed.ts'],
    ],
    [
      'nothing for JavaScript',
      ['tests/a.js'],
      [],
    ],
    [
      'nothing for a snapshot of TypeScript',
      ['tests/a.ts.snap'],
      [],
    ],
    [
      'a folder with a copy of a config',
      ['web/tsconfig.json.bak', 'web/a.ts'],
      ['web/**/*'],
    ],
    [
      'a folder that lint ignores at the root alone',
      ['tests/dist/a.ts'],
      ['tests/**/*'],
    ],
    [
      'nothing for a folder with a config of its own',
      ['web/tsconfig.json', 'web/src/a.ts'],
      [],
    ],
    [
      'a folder beside the one with a config of its own',
      [
        'web/tsconfig.json',
        'web/a.ts',
        'website/a.ts',
      ],
      ['website/**/*'],
    ],
    [
      'nothing for what lint ignores',
      [
        'node_modules/a/a.ts',
        'web/node_modules/a.ts',
        'dist/a.d.ts',
        'plugins/linteljs/hooks/register.tsx',
      ],
      [],
    ],
  ])('names %s', (_, tracked, expected) => {
    const outside = outsideIn(tracked);

    expect(outside).toStrictEqual(expected);
  });

  it('leaves out what its source imports, and names the rest of that folder file by file', () => {
    const outside = outsideIn(['shared/used.ts', 'shared/unused.ts'], ['src/index.ts', 'shared/used.ts']);

    expect(outside).toStrictEqual(['shared/unused.ts']);
  });

  it('names no folder that holds JavaScript its source imports', () => {
    const outside = outsideIn(['shared/used.js', 'shared/unused.ts'], ['src/index.ts', 'shared/used.js']);

    expect(outside).toStrictEqual(['shared/unused.ts']);
  });

  it('takes the list of TypeScript over its own reading of the config', () => {
    const outside = outsideIn(['.storybook/main.ts'], ['src/index.ts'], {});

    expect(outside).toStrictEqual(['.storybook/**/*']);
  });

  it('reads the config itself where TypeScript gave no list', () => {
    const outside = outsideIn(['tests/a.ts'], null);

    expect(outside).toStrictEqual(['tests/**/*']);
  });
});

it('reads the configs a solution references, and what this run writes', () => {
  const outside = outsideOf({
    configs: new Map([
      ['tsconfig.json', { files: [] }],
      ['tsconfig.app.json', { include: ['src'] }],
    ]),
    holders: ['tsconfig.app.json'],
    listed: [],
    tracked: ['src/index.ts', 'shared/used.ts'],
    written: ['src/typings/assets.d.ts', 'typings/assets.d.ts'],
    isOurs: () => {
      return false;
    },
  });

  expect(outside).toStrictEqual(['shared/**/*', 'typings/**/*']);
});

it('holds what this run writes where the root config will read it', () => {
  const outside = outsideOf({
    configs: new Map([['tsconfig.json', { include: ['src'] }]]),
    holders: ['tsconfig.json'],
    listed: ['src/index.ts'],
    tracked: ['src/index.ts'],
    written: ['src/typings/assets.d.ts'],
    isOurs: () => {
      return false;
    },
  });

  expect(outside).toStrictEqual([]);
});
