import { expect, it } from 'vitest';

import { type Change } from '@reconcile/types';

import { manifestNoticesOf } from './manifestNoticeUtils';

const BEFORE = JSON.stringify({
  scripts: {
    dev: 'vite',
    lint: 'oxlint',
  },
  dependencies: { react: '^19.0.0' },
  devDependencies: {
    oxlint: '^1.0.0',
    typescript: '~7.1.2',
  },
});

const AFTER = JSON.stringify({
  scripts: {
    dev: 'vite',
    lint: 'eslint .',
    check: 'npm run lint',
  },
  dependencies: { react: '^19.0.0' },
  devDependencies: {
    eslint: '^10.0.0',
    typescript: '~6.0.3',
  },
});

const updateTo = (path: string, content: string): Change => {
  const change: Change = {
    kind: 'update',
    path,
    content,
    needsApproval: false,
  };

  return change;
};

it('names each script and package of the project that changed, as it was', () => {
  const world = new Map([['package.json', BEFORE]]);
  const notices = manifestNoticesOf(world, [updateTo('.gitignore', 'dist\n'), updateTo('package.json', AFTER)]);

  expect(notices).toStrictEqual([
    'package.json scripts changed:\n    lint: oxlint -> eslint .',
    'package.json packages changed:\n    oxlint: ^1.0.0 -> removed\n    typescript: ~7.1.2 -> ~6.0.3',
  ]);
});

it('leaves out a package the run names elsewhere', () => {
  const world = new Map([['package.json', BEFORE]]);
  const notices = manifestNoticesOf(world, [updateTo('package.json', AFTER)], ['typescript']);
  const packages = notices.at(-1);

  expect(packages).toBe('package.json packages changed:\n    oxlint: ^1.0.0 -> removed');
});

it('says nothing where the project keeps all it had', () => {
  const world = new Map([['package.json', '{}']]);
  const notices = manifestNoticesOf(world, [updateTo('package.json', AFTER)]);

  expect(notices).toStrictEqual([]);
});

it('says nothing of a new package.json', () => {
  const created: Change = {
    kind: 'create',
    path: 'package.json',
    content: AFTER,
    needsApproval: false,
  };
  const absent = manifestNoticesOf(new Map([['package.json', null]]), [created]);
  const unread = manifestNoticesOf(new Map([['package.json', BEFORE]]), [created]);

  expect(absent).toStrictEqual([]);
  expect(unread).toStrictEqual([]);
});
