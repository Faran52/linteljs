import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';
import { Refused } from '@choices/errors/refused/refusedError';

import { type Tree } from '../../../verify/constants';

import { typescriptCheck } from './typescriptUtils';

const TREE: Tree = {
  writes: [],
  projects: [
    {
      dir: 'apps/web',
      shares: [],
    },
    {
      dir: 'packages/core',
      shares: [],
    },
  ],
};

const checking = (manifests: Record<string, Share>, files: Record<string, string> = {}): () => void => {
  const texts = Object.entries(manifests)
    .map(([path, manifest]) => {
      const entry: [string, string] = [path, JSON.stringify(manifest)];

      return entry;
    });
  const world = new Map([...texts, ...Object.entries(files)]);

  return () => {
    typescriptCheck(TREE, world);
  };
};

const listing = (range: string): Share => {
  const manifest: Share = { devDependencies: { typescript: range } };

  return manifest;
};

const refusalOf = (...places: readonly string[]): Refused => {
  const listed = places.join('\n  ');

  return new Refused('nothing was written: linteljs needs TypeScript 6, and a range here can install another. Write '
    + `the one after the arrow, install, and run sync again:\n  ${listed}`);
};

describe('typescriptCheck', () => {
  it.each([
    '^5.9.0',
    '^7',
    '>=6',
    'latest',
    '^6.0.0 || ^5.9.0',
    '~6.0.3 || <6.0.3',
  ])('stops at %s', (range) => {
    const check = checking({ 'apps/web/package.json': listing(range) });

    expect(check).toThrow(refusalOf(`apps/web/package.json devDependencies: ${range} -> ~6.0.3`));
  });

  it.each([
    '^6.0.0',
    '6.x',
    '~6.0.2',
    '6.0.2 || 6.0.3',
  ])('takes %s', (range) => {
    const check = checking({ 'apps/web/package.json': listing(range) });

    expect(check).not.toThrow();
  });

  it('takes a project that lists none', () => {
    const check = checking({ 'package.json': {} });

    expect(check).not.toThrow();
  });

  it('names each place in one message, in both dependency fields and the root', () => {
    const check = checking({
      'apps/web/package.json': {
        dependencies: { typescript: '~5.8.0' },
        devDependencies: { typescript: '~5.9.0' },
      },
      'package.json': {
        ...listing('~6.0.3'),
        overrides: { typescript: '5.9.3' },
      },
    });

    expect(check).toThrow(refusalOf(
      'apps/web/package.json dependencies: ~5.8.0 -> ~6.0.3',
      'apps/web/package.json devDependencies: ~5.9.0 -> ~6.0.3',
      'package.json overrides: 5.9.3 -> ~6.0.3',
    ));
  });

  it.each([
    [
      'pnpm-workspace.yaml',
      'catalog',
      'catalog:',
      'catalog:\n  typescript: ~5.9.3\n',
    ],
    [
      '.yarnrc.yml',
      'catalogs.old',
      'catalog:old',
      'catalogs:\n  old:\n    typescript: ~5.9.3\n',
    ],
  ])('names once the catalog of %s two projects share', (path, field, range, text) => {
    const check = checking({
      'apps/web/package.json': listing(range),
      'packages/core/package.json': listing(range),
    }, { [path]: text });

    expect(check).toThrow(refusalOf(`${path} ${field}: ~5.9.3 -> ~6.0.3`));
  });

  it('leaves a catalog nothing takes', () => {
    const check = checking(
      { 'apps/web/package.json': listing('catalog:') },
      { 'pnpm-workspace.yaml': 'catalog:\n  typescript: ~6.0.3\ncatalogs:\n  old:\n    typescript: ~5.9.3\n' },
    );

    expect(check).not.toThrow();
  });
});
