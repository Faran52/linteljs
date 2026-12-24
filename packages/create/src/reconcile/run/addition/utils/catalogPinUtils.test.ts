import { pick } from 'es-toolkit';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { parsedAs } from '@utils/objectUtils';

import { VERSIONS } from '@assemble/build/tree/constants';
import { isShare, type Share } from '@assemble/utils/shareUtils';

import { pinnedOver } from './catalogPinUtils';

const PINNED = pick(VERSIONS, ['expo', 'typescript']);

describe('pinnedOver', () => {
  const pinnedWith = (dependencies: Record<string, string>, held: Record<string, string>): Share | null => {
    const catalog = new Map(Object.entries(held));
    const text = pinnedOver(JSON.stringify({
      name: 'mobile',
      dependencies,
    }), 'apps/mobile/package.json', catalog, {});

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

  it('takes the version another project pins, over the catalog and ours', () => {
    const text = pinnedOver(JSON.stringify({
      dependencies: {
        qs: '^6.0.0',
        react: '19.3.0',
      },
    }), 'apps/web/package.json', new Map([['react', '^19.3.1']]), { react: '19.2.0' });
    const manifest = parsedAs(text, isShare);

    expect(manifest).toStrictEqual({
      dependencies: {
        qs: '^6.0.0',
        react: '19.2.0',
      },
    });
  });
});
