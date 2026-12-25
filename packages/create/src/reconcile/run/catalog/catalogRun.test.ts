import { expect, it } from 'vitest';

import { type DependencyMoves } from '../../types';
import { catalogEntriesIn } from '../../utils/catalogUtils';

import { catalogRun } from './catalogRun';

const OFFERED = new Map([
  ['@linteljs/eslint-config', '^2.0.0'],
  ['eslint', '^10.0.0'],
  ['jiti', '^2.7.0'],
]);

const foundIn = (text: string, isTaken = false): DependencyMoves => {
  const entries = catalogEntriesIn(text, 'pnpm-workspace.yaml');

  return catalogRun(OFFERED, entries, (name, catalog) => {
    return isTaken && name === 'eslint' && catalog === 'old';
  });
};

const NONE: DependencyMoves = {
  upgrades: [],
  peers: [],
};

it('finds each range behind in the default catalog, and adds no missing name', () => {
  const moves = foundIn('catalog:\n  eslint: ^9.0.0\n  "@linteljs/eslint-config": ^1.0.0\n  vitest: ^4.0.0\n');

  expect(moves).toStrictEqual({
    upgrades: [{
      name: '@linteljs/eslint-config',
      at: 'default',
      from: '^1.0.0',
      to: '^2.0.0',
    }],
    peers: [{
      name: 'eslint',
      at: 'default',
      from: '^9.0.0',
      to: '^10.0.0',
    }],
  });
});

it('finds a named catalog\'s range only where a manifest takes the package from it', () => {
  const text = 'catalogs:\n  old:\n    eslint: ^9.0.0\n    jiti: ^2.0.0\n  older:\n    eslint: ^8.0.0\n';
  const taken = foundIn(text, true);
  const untaken = foundIn(text);

  expect(taken).toStrictEqual({
    upgrades: [],
    peers: [{
      name: 'eslint',
      at: 'old',
      from: '^9.0.0',
      to: '^10.0.0',
    }],
  });

  expect(untaken).toStrictEqual(NONE);
});

it('finds nothing where each is current', () => {
  const moves = foundIn('catalog:\n  eslint: ^10.0.0\n');

  expect(moves).toStrictEqual(NONE);
});
