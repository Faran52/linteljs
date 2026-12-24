import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { type Tree, type TreeProject } from '../../verify/constants';
import { type World } from '../types';

import {
  heldPinsOf,
  listedIn,
  pinsOf,
} from './pinUtils';

const projectOf = (dir: string, versions?: Share): TreeProject => {
  const project: TreeProject = {
    dir,
    shares: [
      {
        source: 'shared',
        share: {},
      },
      {
        source: 'shell',
        share: versions === undefined ? {} : { versions },
      },
    ],
  };

  return project;
};

const EXPO = projectOf('apps/mobile', { react: '19.3.0' });

const WEB = projectOf('apps/web');

const TREE: Tree = {
  writes: [],
  projects: [WEB, EXPO],
};

const WORLD: World = new Map([
  ['apps/mobile/package.json', '{ "dependencies": { "react": "19.2.0", "expo": "~57.0.0" } }'],
  ['apps/web/package.json', '{ "dependencies": { "react": "^19.3.1" }, "devDependencies": { "vite": "^8.0.0" } }'],
  ['apps/docs/package.json', 'edited by hand\n'],
]);

it('reads what a shell pins, and nothing of one that pins none', () => {
  const pinned = pinsOf(EXPO);
  const none = pinsOf(WEB);

  expect(pinned).toStrictEqual({ react: '19.3.0' });
  expect(none).toStrictEqual({});
});

describe('listedIn', () => {
  it('reads both sections of a package.json', () => {
    const listed = listedIn(WORLD, 'apps/web');

    expect(listed).toStrictEqual({
      react: '^19.3.1',
      vite: '^8.0.0',
    });
  });

  it.each(['apps/docs', 'apps/gone'])('reads none of %s', (dir) => {
    const listed = listedIn(WORLD, dir);

    expect(listed).toStrictEqual({});
  });
});

describe('heldPinsOf', () => {
  it('reads each pinned package as the project that pins it has it on disk', () => {
    const held = heldPinsOf(TREE, WORLD, 'apps/admin');

    expect(held).toStrictEqual({ react: '19.2.0' });
  });

  it('reads none of the added project', () => {
    const held = heldPinsOf(TREE, WORLD, 'apps/mobile');

    expect(held).toStrictEqual({});
  });
});
