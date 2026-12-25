import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RangeMove } from '../../types';

import {
  breakingOf,
  dependencyMovesOf,
  isAskedStep,
  isBehind,
  isBelow,
  isCapped,
  isDefaultCatalog,
  isOpenTypescript,
  isUnjudgedTypescript,
  listedTypescriptIn,
  rangesOf,
  stepOf,
} from './moveUtils';

const ESLINT: RangeMove = {
  name: 'eslint',
  from: '^9.0.0',
  to: '^10.4.0',
};

describe('listedTypescriptIn', () => {
  it.each<[string | undefined, string | undefined, string | undefined]>([
    [
      '~6.0.3',
      '~5.9.3',
      '~5.9.3',
    ],
    [
      '~5.9.3',
      '~6.0.3',
      '~5.9.3',
    ],
    [
      '~6.0.2',
      '~6.0.3',
      '~6.0.2',
    ],
    [
      undefined,
      '~6.0.3',
      '~6.0.3',
    ],
    [
      '~6.0.3',
      undefined,
      '~6.0.3',
    ],
    [
      undefined,
      undefined,
      undefined,
    ],
  ])('reads %s and %s for development as %s', (runtime, development, expected) => {
    const listed = listedTypescriptIn({
      dependencies: runtime === undefined ? {} : { typescript: runtime },
      devDependencies: development === undefined ? {} : { typescript: development },
    });

    expect(listed).toBe(expected);
  });
});

describe('a step within a major', () => {
  it.each(['^8.1.0', '8.x'])('goes up from %s', (held) => {
    const step = stepOf(held, '^8.4.5');

    expect(step).toBe('up');
  });
});

describe('isBehind', () => {
  it.each([
    [
      '^8.4.4',
      '^8.4.5',
      true,
    ],
    [
      '^8.4.5',
      '^8.4.5',
      false,
    ],
    [
      '^9.0.0',
      '^8.4.5',
      false,
    ],
    [
      'latest',
      '^8.4.5',
      false,
    ],
  ])('compares %s with %s', (range, than, expected) => {
    const answer = isBehind(range, than);

    expect(answer).toBe(expected);
  });
});

it.each([
  ['~5.9.3', true],
  ['<6', true],
  ['<=5.9', true],
  ['<7', false],
  ['^6.0.2', false],
  ['latest', false],
])('says whether %s takes no version from 6.0 on', (range, expected) => {
  const isOlder = isBelow(range, '6.0');

  expect(isOlder).toBe(expected);
});

it.each([
  ['catalog:', true],
  ['catalog:default', true],
  ['catalog:legacy', false],
])('says whether %s is the default catalog', (range, expected) => {
  const isShared = isDefaultCatalog(range);

  expect(isShared).toBe(expected);
});

it.each([
  [
    'typescript',
    'latest',
    true,
  ],
  [
    'typescript',
    '*',
    true,
  ],
  [
    'typescript',
    '<6',
    true,
  ],
  [
    'typescript',
    'npm:typescript@5.9.3',
    true,
  ],
  [
    'typescript',
    'catalog:legacy',
    true,
  ],
  [
    'typescript',
    'catalog:',
    false,
  ],
  [
    'typescript',
    '>=5.0',
    false,
  ],
  [
    '@typescript/native',
    'npm:typescript@7.1.2',
    false,
  ],
])('says whether %s at %s may stand for any TypeScript', (name, range, expected) => {
  const isOpen = isUnjudgedTypescript(name, range);

  expect(isOpen).toBe(expected);
});

it.each([
  ['>=6', true],
  ['>=  6', true],
  ['>=5.8', true],
  ['> 6', true],
  ['*', true],
  ['x', true],
  ['', true],
  ['6 || 7', true],
  ['7 || 6', true],
  ['^6 || ^7', true],
  ['^7', true],
  ['7.x', true],
  ['6 - 7', true],
  ['>=6 <=7', true],
  ['>=6 <8', true],
  ['latest', true],
  ['<6', true],
  ['^6.0.0', false],
  ['~6.0.3', false],
  ['6.x', false],
  ['6.0.3', false],
  ['=6.0.3', false],
  ['>=6 <7', false],
  ['>= 6  < 7', false],
  ['>=6.0 <6.1', false],
  ['>=6 <=6.9', false],
  ['5.8 - 6.0', false],
  ['^5.9 || ^6.0', false],
  ['catalog:', false],
])('says whether nothing holds TypeScript %s to 6', (range, expected) => {
  const isOpen = isOpenTypescript('typescript', range);

  expect(isOpen).toBe(expected);
});

it('reads no other package so', () => {
  const isOpen = isOpenTypescript('eslint', '>=10');

  expect(isOpen).toBe(false);
});

describe('isCapped', () => {
  it.each([
    ['2.0.0-rc.1', true],
    ['~6.0.3', true],
    ['^8.4.5', false],
    ['catalog:', false],
  ])('reads %s', (range, expected) => {
    const answer = isCapped(range);

    expect(answer).toBe(expected);
  });
});

it.each([
  ['^1.20.3', '1'],
  ['^0.20.3', '0.20'],
])('reads the part of %s that names a breaking release', (range, breaking) => {
  const read = breakingOf(range);

  expect(read).toBe(breaking);
});

describe('stepOf', () => {
  it.each([
    [
      '5.x',
      '~6.0.3',
      'major',
    ],
    [
      '7.*',
      '~6.0.3',
      'down',
    ],
    [
      '^8.4.4',
      '^8.4.5',
      'up',
    ],
    [
      '^8.4.5',
      '^8.4.5',
      'none',
    ],
    [
      '^9.0.0',
      '^8.4.5',
      'none',
    ],
    [
      '^9.39.0',
      '^10.17.0',
      'major',
    ],
    [
      '>=9',
      '^10.17.0',
      'major',
    ],
    [
      '^0.23.1',
      '^0.23.11',
      'up',
    ],
    [
      '^0.22.0',
      '^0.23.11',
      'major',
    ],
    [
      '^0.9.0',
      '^1.0.0',
      'major',
    ],
    [
      '~5.9.3',
      '~6.0.3',
      'major',
    ],
    [
      '^6.0.3',
      '~6.0.3',
      'up',
    ],
    [
      '~6.0.5',
      '~6.0.3',
      'none',
    ],
    [
      '~6.1.0',
      '~6.0.3',
      'down',
    ],
    [
      '~7.1.2',
      '~6.0.3',
      'down',
    ],
    [
      '7',
      '~6.0.3',
      'down',
    ],
    [
      '0.88.3',
      '0.88.2',
      'down',
    ],
    [
      '~0.88.2',
      '0.88.2',
      'up',
    ],
    [
      '5.0.0-rc.1',
      '5.0.0-rc.2',
      'up',
    ],
    [
      '5.0.0-rc.10',
      '5.0.0-rc.2',
      'down',
    ],
    [
      'workspace:*',
      '~6.0.3',
      'none',
    ],
    [
      'latest',
      '~6.0.3',
      'none',
    ],
  ])('reads %s to %s as %s', (held, range, expected) => {
    const step = stepOf(held, range);

    expect(step).toBe(expected);
  });
});

it.each([
  ['~5.9.3', true],
  ['~7.1.2', true],
  ['~6.0.1', false],
  ['~6.0.3', false],
])('asks about a move from %s: %s', (held, expected) => {
  const isAsked = isAskedStep(held, '~6.0.3');

  expect(isAsked).toBe(expected);
});

describe('rangesOf', () => {
  it('reads each range and leaves out what is no text', () => {
    const ranges = rangesOf({
      eslint: '^10.4.0',
      jiti: 2,
    });

    expect(ranges).toStrictEqual(new Map([['eslint', '^10.4.0']]));
  });
});

describe('dependencyMovesOf', () => {
  it('moves a TypeScript that does not say which it installs, and no other such range', () => {
    const typescript: RangeMove = {
      name: 'typescript',
      from: 'latest',
      to: '~6.0.3',
    };
    const { peers } = dependencyMovesOf([
      {
        name: 'eslint',
        from: 'latest',
        to: '^10.0.0',
      },
      typescript,
    ]);

    expect(peers).toStrictEqual([typescript]);
  });

  it('moves a TypeScript that may be past 6', () => {
    const typescript: RangeMove = {
      name: 'typescript',
      from: '^7',
      to: '~6.0.3',
    };
    const { peers } = dependencyMovesOf([typescript]);

    expect(peers).toStrictEqual([typescript]);
  });

  it('splits what is behind or missing into upgrades and peers, and leaves every other name', () => {
    const upgrade: RangeMove = {
      name: '@linteljs/eslint-config',
      from: '^1.5.0',
      to: '^2.0.0',
    };
    const missing: RangeMove = {
      name: 'jiti',
      to: '^2.7.0',
    };
    const moves = dependencyMovesOf([
      upgrade,
      ESLINT,
      missing,
      {
        name: 'vitest',
        from: '^4.0.0',
        to: '^5.0.0',
      },
    ]);

    expect(moves).toStrictEqual({
      upgrades: [upgrade],
      peers: [ESLINT, missing],
    });
  });
});

describe('the range a project is on', () => {
  it.each([
    '9.0.0',
    'v9.0.0',
    '>= 9.0.0',
    '10.3 <11',
  ])('is behind at %s', (from) => {
    const move: RangeMove = {
      ...ESLINT,
      from,
    };
    const { peers } = dependencyMovesOf([move]);

    expect(peers).toStrictEqual([move]);
  });

  it.each([
    '^10.4.0',
    '>=10.5.0',
    'workspace:^9.0.0',
    'catalog:',
    'latest',
  ])('is left alone at %s', (from) => {
    const { peers } = dependencyMovesOf([{
      ...ESLINT,
      from,
    }]);

    expect(peers).toStrictEqual([]);
  });
});
