import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { type DependencyMoves } from '../../types';

import { bunCatalogRun } from './bunCatalogRun';

const PLANNED: Share = {
  workspaces: {
    packages: ['apps/*'],
    catalog: {
      eslint: '^10.0.0',
      jiti: '^2.7.0',
    },
  },
};

const foundIn = (current: Share, planned = PLANNED): DependencyMoves => {
  const plannedText = JSON.stringify(planned);
  const currentText = JSON.stringify(current);

  return bunCatalogRun(plannedText, currentText, 'package.json');
};

it('finds the catalog range behind and adds no missing name', () => {
  const { upgrades, peers } = foundIn({ workspaces: { catalog: { eslint: '^9.0.0' } } });

  expect(upgrades).toStrictEqual([]);

  expect(peers).toStrictEqual([{
    name: 'eslint',
    from: '^9.0.0',
    to: '^10.0.0',
  }]);
});

it.each<[string, Share, Share]>([
  [
    'a named catalog',
    { workspaces: { catalogs: { old: { eslint: '^9.0.0' } } } },
    PLANNED,
  ],
  [
    'a list of globs',
    { workspaces: ['apps/*'] },
    PLANNED,
  ],
  [
    'a manifest planned with no catalog',
    { workspaces: { catalog: { eslint: '^9.0.0' } } },
    {},
  ],
])('finds nothing in %s', (_, current, planned) => {
  const moves = foundIn(current, planned);

  expect(moves).toStrictEqual({
    upgrades: [],
    peers: [],
  });
});
