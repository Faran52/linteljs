import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  catalogMovesOf,
  isBehind,
  isCapped,
  isVersion,
  movesOf,
  rangesOf,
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

describe('isVersion', () => {
  it.each([
    ['~6.0.3', true],
    ['19', true],
    ['workspace:*', false],
    ['latest', false],
  ])('reads %s', (range, expected) => {
    const answer = isVersion(range);

    expect(answer).toBe(expected);
  });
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
