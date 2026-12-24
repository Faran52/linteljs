import { pick } from 'es-toolkit';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { parsedAs } from '@utils/objectUtils';

import { VERSIONS } from '@assemble/build/tree/constants';
import { isShare, type Share } from '@assemble/utils/shareUtils';

import { catalogRangesIn, pinnedOver } from './catalogPinUtils';

const PINNED = pick(VERSIONS, ['expo', 'typescript']);

describe('catalogRangesIn', () => {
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

  it('reads none where there is no root file', () => {
    const catalog = catalogRangesIn(new Map([['package.json', null]]));

    expect([...catalog]).toStrictEqual([]);
  });
});

describe('pinnedOver', () => {
  const pinnedWith = (dependencies: Record<string, string>, held: Record<string, string>): Share | null => {
    const catalog = new Map(Object.entries(held));
    const text = pinnedOver(JSON.stringify({
      name: 'mobile',
      dependencies,
    }), 'apps/mobile/package.json', catalog);

    return parsedAs(text, isShare);
  };

  it('says a version that must be ours where the catalog holds another', () => {
    const manifest = pinnedWith({
      expo: 'catalog:',
      typescript: 'catalog:',
    }, {
      expo: '~57.0.0',
      typescript: '^5.9.0',
    });

    expect(manifest).toStrictEqual({
      name: 'mobile',
      dependencies: PINNED,
    });
  });

  it.each([
    [
      'the catalog holds ours',
      'expo',
      'catalog:',
      PINNED,
    ],
    [
      'the catalog lacks it',
      'expo',
      'catalog:',
      {},
    ],
    [
      'ours takes a range of versions',
      'zod',
      'catalog:',
      { zod: '^3.0.0' },
    ],
    [
      'the project says its own',
      'expo',
      '58.0.0',
      { expo: '~57.0.0' },
    ],
  ])('leaves a version where %s', (_, name, range, held: Record<string, string>) => {
    const manifest = pinnedWith({ [name]: range }, held);

    expect(manifest).toHaveProperty(['dependencies', name], range);
  });
});
