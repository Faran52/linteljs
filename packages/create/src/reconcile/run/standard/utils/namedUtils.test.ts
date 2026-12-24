import { expect, it } from 'vitest';

import { type Tree, type TreeShare } from '../../../../verify/constants';

import { namedPackagesOf } from './namedUtils';

const shareAt = (source: string, name: string): TreeShare => {
  const share: TreeShare = {
    source,
    share: { dependencies: [name] },
  };

  return share;
};

const TREE: Tree = {
  writes: [],
  projects: [{
    dir: '',
    shares: [
      {
        source: 'shared/data/tanstack-query',
        share: { devDependencies: ['query-plugin'] },
      },
      shareAt('shells/astro/data/tanstack-query/form/tanstack-form/hostedFramework/vue', 'vue-query'),
      shareAt('shells/astro/form/tanstack-form', 'vue-form'),
      shareAt('shells/astro/styling/tailwind', 'tailwindcss'),
      shareAt('shells/astro/libraries/zod', 'zod'),
      shareAt('shells/astro', 'astro'),
    ],
  }],
};

it('reads the packages of the answers given, and of no other', () => {
  const packages = namedPackagesOf(TREE, {
    data: 'tanstack-query',
    libraries: ['zod'],
    typeSafety: 'strict',
  });

  expect(packages).toStrictEqual([
    'query-plugin',
    'vue-query',
    'zod',
  ]);
});

it.each([
  ['e2e', 'playwright'],
  ['hostedFramework', 'vue'],
  ['mocking', 'msw'],
  ['router', 'tanstack-router'],
  ['stories', 'storybook'],
  ['styling', 'stylex'],
  ['testing', 'vitest'],
])('reads the packages of a named %s', (key, value) => {
  const tree: Tree = {
    writes: [],
    projects: [{
      dir: '',
      shares: [shareAt(`shells/astro/${key}/${value}`, 'its-package')],
    }],
  };
  const packages = namedPackagesOf(tree, { [key]: value });

  expect(packages).toStrictEqual(['its-package']);
});

it('takes a folder under two answers by the first', () => {
  const packages = namedPackagesOf(TREE, { form: 'tanstack-form' });

  expect(packages).toStrictEqual(['vue-form']);
});

it('reads none where nothing was given', () => {
  const packages = namedPackagesOf(TREE, {});

  expect(packages).toStrictEqual([]);
});
