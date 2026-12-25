import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  catalogEntriesIn,
  catalogNamed,
  catalogsIn,
  defaultRangesOf,
  heldRangeOf,
  movedText,
} from './catalogUtils';

const rangesIn = (text: string, path: string): string[] => {
  return catalogEntriesIn(text, path)
    .map(({
      catalog,
      name,
      range,
    }) => {
      return `${catalog} ${name} ${range}`;
    });
};

describe('catalogEntriesIn', () => {
  it.each(['pnpm-workspace.yaml', '.yarnrc.yml'])('reads the default and the named catalogs of %s alone', (path) => {
    const text = [
      'catalog:',
      '  react: ^19.0.0',
      'catalogs:',
      '  old: { react: ^18.0.0 }',
      '  bare: ^1.0.0',
      'overrides:',
      '  react: ^17.0.0',
      'packageExtensions:',
      '  redux:',
      '    react: ^15.0.0',
      'workspaces:',
      '  catalog:',
      '    react: ^16.0.0',
    ].join('\n');
    const ranges = rangesIn(text, path);

    expect(ranges).toStrictEqual(['default react ^19.0.0', 'old react ^18.0.0']);
  });

  it('reads Bun\'s, beside its workspace globs and at the top level', () => {
    const text = JSON.stringify({
      workspaces: {
        packages: ['apps/*'],
        catalog: { react: '^19.0.0' },
        catalogs: { old: { react: '^18.0.0' } },
      },
      catalog: { zod: '^4.0.0' },
      catalogs: { old: { zod: '^3.0.0' } },
      dependencies: { react: 'catalog:' },
    });
    const ranges = rangesIn(text, 'package.json');

    expect(ranges).toStrictEqual([
      'default react ^19.0.0',
      'old react ^18.0.0',
      'default zod ^4.0.0',
      'old zod ^3.0.0',
    ]);
  });
});

describe('catalogsIn', () => {
  it.each([
    ['pnpm-workspace.yaml', 'catalog:\n  react: ^19.0.0\n'],
    ['.yarnrc.yml', 'catalog:\n  react: ^19.0.0\n'],
  ])('takes the version of %s over one a package.json still holds for Bun', (path, text) => {
    const entries = catalogsIn(new Map([
      [path, text],
      ['package.json', '{ "catalog": { "react": "^18.0.0" } }'],
    ]));
    const held = heldRangeOf(entries, 'react', 'catalog:');
    const ranges = defaultRangesOf(entries);

    expect(held).toBe('^19.0.0');
    expect([...ranges]).toStrictEqual([['react', '^19.0.0']]);
  });

  it('reads none where there is no root file', () => {
    const entries = catalogsIn(new Map([['package.json', null]]));

    expect(entries).toStrictEqual([]);
  });
});

it('gives the ranges of the default catalog, and none of a named one', () => {
  const entries = catalogEntriesIn('catalogs:\n  old:\n    zod: ^3.0.0\ncatalog:\n  react: ^19.0.0\n', '.yarnrc.yml');
  const ranges = defaultRangesOf(entries);

  expect([...ranges]).toStrictEqual([['react', '^19.0.0']]);
});

it.each([
  ['catalog:', 'default'],
  ['catalog:default', 'default'],
  ['catalog:old', 'old'],
  ['npm:catalog:old', undefined],
  ['^19.0.0', undefined],
  [undefined, undefined],
])('reads the catalog %s names', (range, expected) => {
  const named = catalogNamed(range);

  expect(named).toBe(expected);
});

it.each([
  [
    'react',
    'catalog:',
    '^19.0.0',
  ],
  [
    'react',
    'catalog:old',
    '^18.0.0',
  ],
  [
    'react',
    'catalog:none',
    undefined,
  ],
  [
    'zod',
    'catalog:',
    undefined,
  ],
  [
    'react',
    '^19.0.0',
    undefined,
  ],
])('holds for %s at %s', (name, range, expected) => {
  const text = 'catalog: { react: ^19.0.0 }\ncatalogs: { old: { react: ^18.0.0 } }\n';
  const entries = catalogEntriesIn(text, '.yarnrc.yml');
  const held = heldRangeOf(entries, name, range);

  expect(held).toBe(expected);
});

it('writes each range once where it stands, whatever order the moves come in', () => {
  const text = 'catalog: &all { a: ^1.0.0, b: "^2" }\ncatalogs: { same: *all }\n';
  const moves = catalogEntriesIn(text, '.yarnrc.yml')
    .toReversed()
    .map((entry) => {
      const move = {
        entry,
        to: '~10.0.0',
      };

      return move;
    });
  const moved = movedText(text, moves);

  expect(moved).toBe('catalog: &all { a: ~10.0.0, b: "~10.0.0" }\ncatalogs: { same: *all }\n');
});
