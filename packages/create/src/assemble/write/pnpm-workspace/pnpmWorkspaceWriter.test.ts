import { expect, it } from 'vitest';

import { pnpmWorkspaceWriter } from './pnpmWorkspaceWriter';

const VERSIONS = {
  '@nuxt/test-utils': '^4.5.0',
  'lightningcss': '1.30.1',
  'oxc-parser': '0.158.0',
  'typescript': '~6.0.3',
  'wide': '>=1.0.0',
};

const RELEASE_AGE = "minimumReleaseAge: 2880\nminimumReleaseAgeExclude:\n  - '@linteljs/*'\n";

it('writes the release age policy alone for an empty share', () => {
  const text = pnpmWorkspaceWriter({}, VERSIONS, [], {});

  expect(text).toBe(RELEASE_AGE);
});

it('excludes linteljs then each named package at the lowest version of its range, sorted', () => {
  const text = pnpmWorkspaceWriter({ releaseAgeExclude: [
    'typescript',
    'lightningcss',
    '@nuxt/test-utils',
  ] }, VERSIONS, [], {});

  const expected = [
    'minimumReleaseAge: 2880',
    'minimumReleaseAgeExclude:',
    "  - '@linteljs/*'",
    "  - '@nuxt/test-utils@4.5.0'",
    "  - 'lightningcss@1.30.1'",
    "  - 'typescript@6.0.3'",
    '',
  ].join('\n');

  expect(text).toBe(expected);
});

it('throws on a release age exclusion with no catalog version, naming it', () => {
  const write = (): string => {
    return pnpmWorkspaceWriter({ releaseAgeExclude: ['unpinned'] }, VERSIONS, [], {});
  };

  expect(write).toThrow('unpinned has no version');
});

it('throws on a release age exclusion whose range is not a single version', () => {
  const write = (): string => {
    return pnpmWorkspaceWriter({ releaseAgeExclude: ['wide'] }, VERSIONS, [], {});
  };

  expect(write).toThrow('wide pins >=1.0.0, not a single version');
});

it('allows each build sorted, every name quoted', () => {
  const text = pnpmWorkspaceWriter({ allowBuilds: [
    'unrs-resolver',
    'msw',
    '@swc/core',
  ] }, VERSIONS, [], {});

  expect(text).toBe(`allowBuilds:\n  '@swc/core': true\n  'msw': true\n  'unrs-resolver': true\n\n${RELEASE_AGE}`);
});

it('pins each override under its parent at the catalog version, sorted, after the builds and release age', () => {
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
  }, VERSIONS, [], {});

  const expected = [
    'allowBuilds:',
    "  'msw': true",
    '',
    'minimumReleaseAge: 2880',
    'minimumReleaseAgeExclude:',
    "  - '@linteljs/*'",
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
  }, VERSIONS, [], {});

  expect(text).toBe(`${RELEASE_AGE}\noverrides:\n  '@analogjs/vite-plugin-angular>oxc-parser': '0.158.0'\n`);
});

it('throws on an override with no catalog version, naming it', () => {
  const write = (): string => {
    return pnpmWorkspaceWriter({ overrides: [
      {
        parent: 'parent',
        name: 'unpinned',
      },
    ] }, VERSIONS, [], {});
  };

  expect(write).toThrow('unpinned has no version');
});

it('throws on overrides that are not a list of objects', () => {
  const notList = (): string => {
    return pnpmWorkspaceWriter({ overrides: 'lightningcss' }, VERSIONS, [], {});
  };

  const notObjects = (): string => {
    return pnpmWorkspaceWriter({ overrides: ['lightningcss'] }, VERSIONS, [], {});
  };

  expect(notList).toThrow('share key overrides must be a list');
  expect(notObjects).toThrow('share key overrides must list objects');
});

it('lists the workspace globs first when given', () => {
  const text = pnpmWorkspaceWriter({}, VERSIONS, [
    'apps/*',
    'packages/*',
  ], {});
  const expected = `packages:\n  - 'apps/*'\n  - 'packages/*'\n\n${RELEASE_AGE}`;

  expect(text).toBe(expected);
});

it('lists the catalog after the workspace globs, each name and range quoted', () => {
  const text = pnpmWorkspaceWriter({}, VERSIONS, ['apps/*'], {
    '@nuxt/test-utils': '^4.5.0',
    'typescript': '~6.0.3',
  });
  const catalog = "catalog:\n  '@nuxt/test-utils': '^4.5.0'\n  'typescript': '~6.0.3'\n";
  const expected = `packages:\n  - 'apps/*'\n\n${catalog}\n${RELEASE_AGE}`;

  expect(text).toBe(expected);
});
