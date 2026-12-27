import { expect, it } from 'vitest';

import { pnpmWorkspaceWriter } from './pnpmWorkspaceWriter';

const VERSIONS = {
  '@nuxt/test-utils': '^4.5.0',
  'lightningcss': '1.30.1',
  'oxc-parser': '0.158.0',
  'typescript': '~6.0.3',
  'wide': '>=1.0.0',
};

const GLOBS = ['apps/*'];
const CATALOG = { zod: '^4.0.0' };
const OPENING = "packages:\n  - 'apps/*'\n\ncatalog:\n  'zod': '^4.0.0'\n\n";
const RELEASE_AGE = "minimumReleaseAge: 2880\nminimumReleaseAgeExclude:\n  - '@linteljs/*'\n";

it('writes the globs, the catalog and the release age policy for an empty share', () => {
  const text = pnpmWorkspaceWriter({}, VERSIONS, GLOBS, CATALOG);

  expect(text).toBe(`${OPENING}${RELEASE_AGE}`);
});

it('leaves out the globs and the catalog of a single repo', () => {
  const text = pnpmWorkspaceWriter({ allowBuilds: ['sharp'] }, VERSIONS, [], {});

  expect(text).toBe(`allowBuilds:\n  'sharp': true\n\n${RELEASE_AGE}`);
});

it('excludes linteljs then each named package at the lowest version of its range, sorted', () => {
  const text = pnpmWorkspaceWriter({ releaseAgeExclude: [
    'typescript',
    'lightningcss',
    '@nuxt/test-utils',
  ] }, VERSIONS, GLOBS, CATALOG);

  const expected = [
    'minimumReleaseAge: 2880',
    'minimumReleaseAgeExclude:',
    "  - '@linteljs/*'",
    "  - '@nuxt/test-utils@4.5.0'",
    "  - 'lightningcss@1.30.1'",
    "  - 'typescript@6.0.3'",
    '',
  ].join('\n');

  expect(text).toBe(`${OPENING}${expected}`);
});

it('throws on a release age exclusion with no catalog version, naming it', () => {
  const write = (): string => {
    return pnpmWorkspaceWriter({ releaseAgeExclude: ['unpinned'] }, VERSIONS, GLOBS, CATALOG);
  };

  expect(write).toThrow('unpinned has no version');
});

it('throws on a release age exclusion whose range is not a single version', () => {
  const write = (): string => {
    return pnpmWorkspaceWriter({ releaseAgeExclude: ['wide'] }, VERSIONS, GLOBS, CATALOG);
  };

  expect(write).toThrow('wide pins >=1.0.0, not a single version');
});

it('allows each build sorted, every name quoted', () => {
  const text = pnpmWorkspaceWriter({ allowBuilds: [
    'unrs-resolver',
    'msw',
    '@swc/core',
  ] }, VERSIONS, GLOBS, CATALOG);

  const builds = "allowBuilds:\n  '@swc/core': true\n  'msw': true\n  'unrs-resolver': true\n";

  expect(text).toBe(`${OPENING}${builds}\n${RELEASE_AGE}`);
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
  }, VERSIONS, GLOBS, CATALOG);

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

  expect(text).toBe(`${OPENING}${expected}`);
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
  }, VERSIONS, GLOBS, CATALOG);

  expect(text).toBe(`${OPENING}${RELEASE_AGE}\noverrides:\n  '@analogjs/vite-plugin-angular>oxc-parser': '0.158.0'\n`);
});

it('lists every glob and then the catalog, each name and range quoted', () => {
  const text = pnpmWorkspaceWriter({}, VERSIONS, ['apps/*', 'packages/*'], {
    '@nuxt/test-utils': '^4.5.0',
    'typescript': '~6.0.3',
  });
  const catalog = "catalog:\n  '@nuxt/test-utils': '^4.5.0'\n  'typescript': '~6.0.3'\n";
  const expected = `packages:\n  - 'apps/*'\n  - 'packages/*'\n\n${catalog}\n${RELEASE_AGE}`;

  expect(text).toBe(expected);
});
