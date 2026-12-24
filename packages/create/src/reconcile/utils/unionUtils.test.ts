import {
  describe,
  expect,
  it,
} from 'vitest';

import { type ShareValue } from '@assemble/utils/shareUtils';

import { unionOf } from './unionUtils';

const CATALOG = { vite: '^8.0.0' };

const oursWinning = (theirs: ShareValue | undefined, ours: ShareValue): ShareValue => {
  return unionOf(theirs, ours, (_held, item) => {
    return item;
  });
};

const theirsWinning = (theirs: ShareValue | undefined, ours: ShareValue): ShareValue => {
  return unionOf(theirs, ours, (held) => {
    return held;
  });
};

describe('unionOf', () => {
  it('joins the lists and the objects at every depth, the project items first and each once', () => {
    const theirs = {
      packages: ['libs/*', 'apps/*'],
      catalog: { dayjs: '^1.0.0' },
    };
    const union = oursWinning(theirs, {
      packages: ['apps/*', 'packages/*'],
      catalog: CATALOG,
    });

    expect(union).toStrictEqual({
      packages: [
        'libs/*',
        'apps/*',
        'packages/*',
      ],
      catalog: {
        dayjs: '^1.0.0',
        vite: '^8.0.0',
      },
    });

    expect(theirs).toStrictEqual({
      packages: ['libs/*', 'apps/*'],
      catalog: { dayjs: '^1.0.0' },
    });
  });

  it('joins two lists', () => {
    const union = oursWinning(['old'], ['old', 'esbuild']);

    expect(union).toStrictEqual(['old', 'esbuild']);
  });

  it.each([
    [
      'the project',
      ['libs/*'],
      {
        packages: ['apps/*'],
        catalog: CATALOG,
      },
    ],
    [
      'the Tree',
      {
        packages: ['libs/*'],
        catalog: CATALOG,
      },
      ['apps/*'],
    ],
  ])('joins the globs %s lists with the object of the other', (_, theirs, ours) => {
    const union = oursWinning(theirs, ours);

    expect(union).toStrictEqual({
      packages: ['libs/*', 'apps/*'],
      catalog: CATALOG,
    });
  });

  it.each<[ShareValue, ShareValue]>([
    ['^7.0.0', '^8.0.0'],
    ['odd', CATALOG],
    [CATALOG, 'odd'],
    ['odd', ['apps/*']],
    [['apps/*'], 'odd'],
  ])('settles %j against %j', (theirs, ours) => {
    const byOurs = oursWinning({ field: theirs }, { field: ours });
    const byTheirs = theirsWinning({ field: theirs }, { field: ours });

    expect(byOurs).toStrictEqual({ field: ours });
    expect(byTheirs).toStrictEqual({ field: theirs });
  });

  it('takes what the project lacks, whichever wins', () => {
    const byOurs = oursWinning(undefined, { catalog: CATALOG });
    const byTheirs = theirsWinning({}, { catalog: CATALOG });

    expect(byOurs).toStrictEqual({ catalog: CATALOG });
    expect(byTheirs).toStrictEqual({ catalog: CATALOG });
  });
});
