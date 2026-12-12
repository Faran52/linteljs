import { expect, it } from 'vitest';

import { pnpmWorkspaceWriter } from './pnpmWorkspaceWriter';

const VERSIONS = {
  'lightningcss': '1.30.1',
  'oxc-parser': '0.158.0',
};

it('allows each build sorted, every name quoted', () => {
  const text = pnpmWorkspaceWriter({ allowBuilds: [
    'unrs-resolver',
    'msw',
    '@swc/core',
  ] }, VERSIONS);

  expect(text).toBe("allowBuilds:\n  '@swc/core': true\n  'msw': true\n  'unrs-resolver': true\n");
});

it('pins each override under its parent at the catalog version, sorted, after the builds', () => {
  const text = pnpmWorkspaceWriter({
    allowBuilds: ['msw'],
    overrides: [
      {
        parent: 'react-native-css',
        name: 'lightningcss',
      },
      {
        parent: '@expo/metro-config',
        name: 'lightningcss',
      },
    ],
  }, VERSIONS);

  const expected = [
    'allowBuilds:',
    "  'msw': true",
    '',
    'overrides:',
    "  '@expo/metro-config>lightningcss': '1.30.1'",
    "  'react-native-css>lightningcss': '1.30.1'",
    '',
  ].join('\n');

  expect(text).toBe(expected);
});

it('leaves an empty block out', () => {
  const text = pnpmWorkspaceWriter({
    allowBuilds: [],
    overrides: [
      {
        parent: '@analogjs/vite-plugin-angular',
        name: 'oxc-parser',
      },
    ],
  }, VERSIONS);

  expect(text).toBe("overrides:\n  '@analogjs/vite-plugin-angular>oxc-parser': '0.158.0'\n");
});

it('throws on an override with no catalog version, naming it', () => {
  const write = (): string => {
    return pnpmWorkspaceWriter({ overrides: [
      {
        parent: 'parent',
        name: 'unpinned',
      },
    ] }, VERSIONS);
  };

  expect(write).toThrow('unpinned has no version');
});

it('throws on overrides that are not a list of objects', () => {
  const notList = (): string => {
    return pnpmWorkspaceWriter({ overrides: 'lightningcss' }, VERSIONS);
  };

  const notObjects = (): string => {
    return pnpmWorkspaceWriter({ overrides: ['lightningcss'] }, VERSIONS);
  };

  expect(notList).toThrow('share key overrides must be a list');
  expect(notObjects).toThrow('share key overrides must list objects');
});
