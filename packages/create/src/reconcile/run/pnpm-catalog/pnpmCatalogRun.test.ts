import { expect, it } from 'vitest';

import { pnpmCatalogRun } from './pnpmCatalogRun';

const PLANNED = "catalog:\n  'eslint': '^10.0.0'\n  'jiti': '^2.7.0'\n";

it('finds the catalog range behind, quoted or bare, and adds no missing name', () => {
  const { upgrades, peers } = pnpmCatalogRun(PLANNED, 'catalog:\n  eslint: "^9.0.0"\n');

  expect(upgrades).toStrictEqual([]);

  expect(peers).toStrictEqual([{
    name: 'eslint',
    from: '^9.0.0',
    to: '^10.0.0',
  }]);
});

it('leaves a named catalog, and a file planned with no catalog', () => {
  const named = pnpmCatalogRun(PLANNED, 'catalogs:\n  old:\n    eslint: ^9.0.0\n');
  const single = pnpmCatalogRun('minimumReleaseAge: 2880\n', 'catalog:\n  eslint: ^9.0.0\n');
  const none = {
    upgrades: [],
    peers: [],
  };

  expect(named).toStrictEqual(none);
  expect(single).toStrictEqual(none);
});
