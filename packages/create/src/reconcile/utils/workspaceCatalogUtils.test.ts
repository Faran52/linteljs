import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  bunCatalogIn,
  catalogRangesIn,
  pnpmCatalogIn,
} from './workspaceCatalogUtils';

it('reads pnpm\'s catalog without the quotes', () => {
  const catalog = pnpmCatalogIn("catalog:\n  react: '^18.0.0'\n  zod: ^3.0.0\n");

  expect([...catalog]).toStrictEqual([['react', '^18.0.0'], ['zod', '^3.0.0']]);
});

it('reads none of Bun\'s from a list of globs', () => {
  const catalog = bunCatalogIn('{ "workspaces": ["apps/*"] }', 'package.json');

  expect([...catalog]).toStrictEqual([]);
});

describe('catalogRangesIn', () => {
  it('reads Yarn\'s catalog', () => {
    const yarn = catalogRangesIn(new Map([['.yarnrc.yml', 'catalog:\n  react: ^18.0.0\n']]));

    expect([...yarn]).toStrictEqual([['react', '^18.0.0']]);
  });

  it('reads pnpm\'s catalog and Bun\'s', () => {
    const pnpm = catalogRangesIn(new Map([
      ['pnpm-workspace.yaml', "catalog:\n  react: '^18.0.0'\n"],
      ['package.json', '{}'],
    ]));
    const bun = catalogRangesIn(new Map([
      ['package.json', '{ "workspaces": { "packages": [], "catalog": { "react": "^18.0.0" } } }'],
    ]));

    expect([...pnpm]).toStrictEqual([['react', '^18.0.0']]);
    expect([...bun]).toStrictEqual([['react', '^18.0.0']]);
  });

  it('takes pnpm\'s version over one a package.json still holds for Bun', () => {
    const catalog = catalogRangesIn(new Map([
      ['pnpm-workspace.yaml', 'catalog:\n  react: ^19.0.0\n'],
      ['package.json', '{ "workspaces": { "catalog": { "react": "^18.0.0" } } }'],
    ]));

    expect([...catalog]).toStrictEqual([['react', '^19.0.0']]);
  });

  it('reads none where there is no root file', () => {
    const catalog = catalogRangesIn(new Map([['package.json', null]]));

    expect([...catalog]).toStrictEqual([]);
  });
});
