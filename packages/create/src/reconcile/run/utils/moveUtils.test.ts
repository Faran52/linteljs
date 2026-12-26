import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RangeMove } from '../../types';

import {
  dependencyMovesOf,
  isBelow,
  isRefusedTypescript,
  rangesOf,
} from './moveUtils';

const ESLINT: RangeMove = {
  name: 'eslint',
  from: '^9.0.0',
  to: '^10.4.0',
};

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
  '^5.9',
  '~6.1.0',
  '^7',
  '7.x',
  '7 || 6',
  '6 || 7',
  '^6 || ^7',
  '6 - 7',
  '5.8 - 6.0',
  '>=5.8',
  '>=6',
  '>=  6',
  '> 6',
  '>=6 <=7',
  '>=6 <8',
  '<6',
  '<=6.0',
  '*',
  'x',
  '',
  'latest',
  'npm:typescript@6.0.3',
  'catalog:',
])('refuses TypeScript %s', (range) => {
  const isRefused = isRefusedTypescript(range);

  expect(isRefused).toBe(true);
});

it.each([
  '^6.0.0',
  '~6.0.3',
  '6.x',
  '6.0.*',
  '6.0.3',
  '=6.0.3',
  '>=6 <7',
  '>= 6  < 7',
  '>=6.0 <6.1',
])('takes TypeScript %s', (range) => {
  const isRefused = isRefusedTypescript(range);

  expect(isRefused).toBe(false);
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
