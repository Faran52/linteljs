import { expect, it } from 'vitest';

import { type Change, type World } from '@reconcile/types';

import {
  manifestAfter,
  manifestIn,
  offeredBy,
  packagesIn,
} from './manifestUtils';

const HELD = '{ "name": "mine" }';

const WORLD: World = new Map([['package.json', HELD]]);

it('reads the packages of both fields, a runtime one first', () => {
  const packages = packagesIn({
    dependencies: { react: '^19.0.0' },
    devDependencies: {
      react: '^18.0.0',
      vite: '^8.0.0',
    },
  });

  expect(packages).toStrictEqual({
    react: '^19.0.0',
    vite: '^8.0.0',
  });
});

it('reads the package.json a run writes, and else the one it finds', () => {
  const removed: Change = {
    kind: 'remove',
    path: 'package.json',
    needsApproval: false,
  };
  const updated: Change = {
    kind: 'update',
    path: 'package.json',
    content: '{ "name": "ours" }',
    needsApproval: false,
  };
  const written = manifestAfter(WORLD, [removed, updated]);
  const found = manifestAfter(WORLD, []);
  const none = manifestAfter(new Map(), []);

  expect(written).toStrictEqual({ name: 'ours' });
  expect(found).toStrictEqual({ name: 'mine' });
  expect(none).toStrictEqual({});
});

it('reads the package.json of the project alone, and none as empty', () => {
  const found = manifestIn(WORLD);
  const none = manifestIn(WORLD, 'apps/web/package.json');

  expect(found).toStrictEqual({ name: 'mine' });
  expect(none).toStrictEqual({});
});

it('reads the packages the Tree writes', () => {
  const packages = offeredBy({
    writes: [{
      path: 'package.json',
      content: '{ "devDependencies": { "eslint": "^10.0.0" } }',
      source: 'assemble/write/package-json',
    }],
    projects: [],
  });

  expect(packages).toStrictEqual({ eslint: '^10.0.0' });
});
