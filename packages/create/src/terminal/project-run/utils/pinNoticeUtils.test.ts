import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';
import { type World } from '@reconcile/types';

import { type Tree, type TreeProject } from '../../../verify/constants';

import { pinNoticesOf } from './pinNoticeUtils';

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

const EXPO = projectOf('apps/mobile', {
  'react': '19.3.0',
  '@types/react': '~19.3.0',
});

const WEB = projectOf('apps/web');

const TREE: Tree = {
  writes: [],
  projects: [
    WEB,
    projectOf('apps/admin'),
    projectOf('packages/core'),
    projectOf('packages/ui'),
    projectOf('apps/kiosk', { react: '19.2.0' }),
    EXPO,
  ],
};

const WORLD: World = new Map([
  ['pnpm-workspace.yaml', "catalog:\n  '@types/react': '^19.3.4'\ncatalogs:\n  old:\n    react: ^18.3.1\n"],
  ['apps/web/package.json', '{ "dependencies": { "react": "^19.3.1", "@types/react": "catalog:" } }'],
  ['apps/admin/package.json', '{ "dependencies": { "react": "19.3.0" } }'],
  ['apps/kiosk/package.json', '{ "dependencies": { "react": "19.2.0" } }'],
  ['packages/ui/package.json', '{ "devDependencies": { "react": "catalog:old" } }'],
  ['packages/core/package.json', '{ "devDependencies": { "typescript": "~6.0.3" } }'],
]);

it('names each project on another version than the added one pins, but one with a pin of its own', () => {
  const notices = pinNoticesOf(TREE, WORLD, 'apps/mobile');

  expect(notices).toStrictEqual([
    'apps/mobile pins its React, and a workspace runs on one: with two installed, its check fails. '
    + 'Set these exact versions, then install again:\n'
    + '  apps/web/package.json: react ^19.3.1 -> 19.3.0, @types/react ^19.3.4 -> ~19.3.0\n'
    + '  packages/ui/package.json: react ^18.3.1 -> 19.3.0',
  ]);
});

it.each(['apps/web', 'apps/gone'])('says nothing where %s, the added one, pins none', (added) => {
  const notices = pinNoticesOf(TREE, WORLD, added);

  expect(notices).toStrictEqual([]);
});
