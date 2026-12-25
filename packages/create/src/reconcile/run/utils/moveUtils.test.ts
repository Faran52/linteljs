import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  catalogMovesOf,
  isAskedStep,
  isBehind,
  isBelow,
  isCapped,
  isDefaultCatalog,
  isUnjudgedTypescript,
  movesOf,
  rangesOf,
  stepOf,
} from './moveUtils';

const PLANNED = new Map([
  ['@linteljs/eslint-config', '^2.0.0'],
  ['eslint', '^10.4.0'],
  ['jiti', '^2.7.0'],
  ['vitest', '^5.0.0'],
]);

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

describe('movesOf', () => {
  it('moves a TypeScript that does not say which it installs, and no other such range', () => {
    const planned = new Map([['eslint', '^10.0.0'], ['typescript', '~6.0.3']]);
    const installed = new Map([['eslint', 'latest'], ['typescript', 'latest']]);
    const { peers } = movesOf(planned, installed);

    expect(peers).toStrictEqual([{
      name: 'typescript',
      from: 'latest',
      to: '~6.0.3',
    }]);
  });

  it('splits what is behind or missing into upgrades and peers, and leaves every other name', () => {
    const moves = movesOf(PLANNED, new Map([
      ['@linteljs/eslint-config', '^1.5.0'],
      ['eslint', '^9.0.0'],
      ['vitest', '^4.0.0'],
    ]));

    expect(moves).toStrictEqual({
      upgrades: [{
        name: '@linteljs/eslint-config',
        from: '^1.5.0',
        to: '^2.0.0',
      }],
      peers: [
        {
          name: 'eslint',
          from: '^9.0.0',
          to: '^10.4.0',
        },
        {
          name: 'jiti',
          to: '^2.7.0',
        },
      ],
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
    const { peers } = catalogMovesOf(PLANNED, new Map([['eslint', from]]));

    expect(peers).toStrictEqual([{
      name: 'eslint',
      from,
      to: '^10.4.0',
    }]);
  });

  it.each([
    '^10.4.0',
    '>=10.5.0',
    'workspace:^9.0.0',
    'catalog:',
    'latest',
  ])('is left alone at %s', (from) => {
    const { peers } = catalogMovesOf(PLANNED, new Map([['eslint', from]]));

    expect(peers).toStrictEqual([]);
  });
});

describe('catalogMovesOf', () => {
  it('moves what is behind and never adds a name the catalog lacks', () => {
    const moves = catalogMovesOf(PLANNED, new Map([['eslint', '^9.0.0']]));

    expect(moves).toStrictEqual({
      upgrades: [],
      peers: [{
        name: 'eslint',
        from: '^9.0.0',
        to: '^10.4.0',
      }],
    });
  });
});
