import { isString } from 'es-toolkit';
import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';
import { type World } from '@reconcile/types';
import { jsonObjectOf } from '@reconcile/utils/jsonUtils';

import { uncataloguedOf } from './heldCatalogUtils';

const worldOf = (held: string): World => {
  const world: World = new Map([
    ['package.json', JSON.stringify({
      name: 'mine',
      typescript: 'catalog:',
      devDependencies: {
        eslint: 'catalog:',
        typescript: held,
      },
    })],
  ]);

  return world;
};

const manifestOf = (world: World): Share => {
  const text = world.get('package.json');

  return jsonObjectOf(isString(text) ? text : '', 'package.json');
};

it.each([
  ['catalog:', '~5.9.3'],
  ['catalog:default', '~7.1.2'],
  ['catalog:', 'latest'],
])('reads %s as the %s it stands for', (held, version) => {
  const world = worldOf(held);
  const read = uncataloguedOf(world, version);
  const manifest = manifestOf(read);

  expect(manifest).toStrictEqual({
    name: 'mine',
    typescript: 'catalog:',
    devDependencies: {
      eslint: 'catalog:',
      typescript: version,
    },
  });
});

it('reads both dependency fields, and no other that names it', () => {
  const manifest = {
    dependencies: { typescript: 'catalog:' },
    overrides: { typescript: 'catalog:' },
  };
  const world: World = new Map([['package.json', JSON.stringify(manifest)]]);
  const read = uncataloguedOf(world, '~5.9.3');
  const kept = manifestOf(read);

  expect(kept).toStrictEqual({
    dependencies: { typescript: '~5.9.3' },
    overrides: { typescript: 'catalog:' },
  });
});

it('leaves a range of the project own as it is', () => {
  const world = worldOf('^6.0.2');
  const read = uncataloguedOf(world, '~5.9.3');
  const manifest = manifestOf(read);

  expect(manifest).toHaveProperty('devDependencies.typescript', '^6.0.2');
});

it('leaves a catalog the setup can take', () => {
  const world = worldOf('catalog:');
  const read = uncataloguedOf(world, '~6.0.3');

  expect(read).toBe(world);
});

it('leaves a project without a catalog', () => {
  const world = worldOf('~5.9.3');
  const read = uncataloguedOf(world, undefined);

  expect(read).toBe(world);
});
