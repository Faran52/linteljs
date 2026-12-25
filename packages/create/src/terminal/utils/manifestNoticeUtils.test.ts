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

it('names each other field that changed by its path, and none that stayed or only grew', () => {
  const before = JSON.stringify({
    name: 'mine',
    type: 'commonjs',
    private: false,
    engines: {
      node: '>=18',
      yarn: '>=1',
    },
    imports: 'odd',
    msw: { workerDirectory: ['static'] },
    linteljs: { target: 'react' },
    workspaces: {
      packages: ['libs/*'],
      catalog: { vite: '^6.0.0' },
    },
    trustedDependencies: ['sharp'],
  });
  const after = JSON.stringify({
    name: 'mine',
    type: 'module',
    private: true,
    engines: { node: '>=26' },
    imports: { '#lib/*': './src/lib/*' },
    msw: { workerDirectory: ['public'] },
    workspaces: {
      packages: ['libs/*', 'apps/*'],
      catalog: { vite: '^8.0.0' },
    },
    trustedDependencies: ['sharp', 'esbuild'],
  });
  const notices = manifestNoticesOf(new Map([['package.json', before]]), [updateTo('package.json', after)]);
  const lines = [
    'package.json fields changed:',
    'type: commonjs -> module',
    'private: false -> true',
    'engines.node: >=18 -> >=26',
    'engines.yarn: >=1 -> removed',
    'imports: odd -> {"#lib/*":"./src/lib/*"}',
    'msw.workerDirectory: ["static"] -> ["public"]',
    'linteljs.target: react -> removed',
    'workspaces.catalog.vite: ^6.0.0 -> ^8.0.0',
  ];

  expect(notices).toStrictEqual([lines.join('\n    ')]);
});

it('names the second version of a package both dependency fields list, but for one said elsewhere', () => {
  const before = JSON.stringify({
    dependencies: {
      typescript: '~5.9.3',
      vite: '^6.0.0',
    },
    devDependencies: {
      typescript: '~5.8.0',
      vite: '^5.0.0',
    },
  });
  const after = JSON.stringify({
    dependencies: {
      typescript: '~6.0.3',
      vite: '^6.0.0',
    },
    devDependencies: {
      typescript: '~6.0.3',
      vite: '^8.0.0',
    },
  });
  const world = new Map([['package.json', before]]);
  const notices = manifestNoticesOf(world, [updateTo('package.json', after)], ['typescript']);

  expect(notices).toStrictEqual(['package.json fields changed:\n    devDependencies.vite: ^5.0.0 -> ^8.0.0']);
});

it('reads each package.json, with the advice only where a package was removed', () => {
  const web = 'apps/web/package.json';
  const world = new Map([
    ['package.json', '{ "devDependencies": { "globals": "^16.5.0" } }'],
    [web, '{ "scripts": "odd", "dependencies": { "react": "^18.0.0" } }'],
  ]);
  const notices = manifestNoticesOf(world, [
    updateTo('package.json', '{ "devDependencies": {} }'),
    updateTo(web, '{ "scripts": {}, "dependencies": { "react": "^19.0.0" } }'),
  ], [], '. Put it back');

  expect(notices).toStrictEqual([
    'package.json packages changed. Put it back:\n    globals: ^16.5.0 -> removed',
    'apps/web/package.json packages changed:\n    react: ^18.0.0 -> ^19.0.0',
  ]);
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
