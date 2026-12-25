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

const settingsOf = (version: string): string => {
  return `catalog:\n  eslint: ^9.0.0\n  typescript: ${version}\n`;
};

const manifestOf = (world: World): Share => {
  const text = world.get('package.json');

  return jsonObjectOf(isString(text) ? text : '', 'package.json');
};

it.each([
  ['catalog:', '~5.9.3'],
  ['catalog:default', '~7.1.2'],
])('reads %s as the %s it stands for', (held, version) => {
  const world = worldOf(held);
  const settings = settingsOf(version);
  const read = uncataloguedOf(world, settings);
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

it('leaves a range of the project own as it is', () => {
  const world = worldOf('^6.0.2');
  const settings = settingsOf('~5.9.3');
  const read = uncataloguedOf(world, settings);
  const manifest = manifestOf(read);

  expect(manifest).toHaveProperty('devDependencies.typescript', '^6.0.2');
});

it('leaves a catalog the setup can take', () => {
  const world = worldOf('catalog:');
  const settings = settingsOf('~6.0.3');
  const read = uncataloguedOf(world, settings);

  expect(read).toBe(world);
});

it('leaves a project without a catalog', () => {
  const world = worldOf('~5.9.3');
  const read = uncataloguedOf(world, null);

  expect(read).toBe(world);
});
