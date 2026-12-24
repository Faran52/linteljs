import {
  describe,
  expect,
  it,
} from 'vitest';

import { pnpmWorkspaceMerge } from './pnpmWorkspaceMerge';

const TREE = [
  'packages:',
  "  - 'apps/*'",
  '',
  'catalog:',
  "  'vite': '7.0.0'",
  '',
  'allowBuilds:',
  "  'esbuild': true",
  "  'sharp': true",
  '',
  'minimumReleaseAge: 2880',
  'minimumReleaseAgeExclude:',
  "  - '@linteljs/*'",
  '',
  'overrides:',
  "  'a>b': '1.0.0'",
  '',
].join('\n');

const SINGLE = [
  'allowBuilds:',
  "  'esbuild': true",
  '',
  'minimumReleaseAge: 2880',
  'minimumReleaseAgeExclude:',
  "  - '@linteljs/*'",
  '',
].join('\n');

describe('pnpmWorkspaceMerge', () => {
  it('writes the Tree blocks into an empty file', () => {
    const merged = pnpmWorkspaceMerge('', TREE);
    const expected = [
      'packages:',
      "  - 'apps/*'",
      '',
      'catalog:',
      "  'vite': '7.0.0'",
      'allowBuilds:',
      "  'esbuild': true",
      "  'sharp': true",
      '',
      'minimumReleaseAge: 2880',
      'minimumReleaseAgeExclude:',
      "  - '@linteljs/*'",
      '',
      'overrides:',
      "  'a>b': '1.0.0'",
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it('keeps the file blocks and values, adding the catalog, builds and overrides it lacks, in key order', () => {
    const world = [
      'packages:',
      "  - 'libs/*'",
      'allowBuilds:',
      "  'sharp': false",
      '  core-js: true',
      'minimumReleaseAge: 60',
      'overrides:',
      "  'x': '1'",
    ].join('\n');
    const merged = pnpmWorkspaceMerge(world, TREE);
    const expected = [
      'catalog:',
      "  'vite': '7.0.0'",
      'packages:',
      "  - 'libs/*'",
      'allowBuilds:',
      '  core-js: true',
      "  'esbuild': true",
      "  'sharp': false",
      'minimumReleaseAge: 60',
      'overrides:',
      "  'a>b': '1.0.0'",
      "  'x': '1'",
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it('merges the catalog as a union of entries in key order, the Tree winning a shared key', () => {
    const world = [
      'catalog:',
      "  'zod': '4.0.0'",
      "  'vite': '6.0.0'",
      '  react: 19.0.0',
      '',
      'minimumReleaseAge: 2880',
      'minimumReleaseAgeExclude:',
      "  - '@linteljs/*'",
      '',
    ].join('\n');
    const tree = [
      'catalog:',
      "  'vite': '7.0.0'",
      "  'eslint': '10.0.0'",
      '',
    ].join('\n');
    const merged = pnpmWorkspaceMerge(world, tree);
    const expected = [
      'catalog:',
      "  'eslint': '10.0.0'",
      '  react: 19.0.0',
      "  'vite': '7.0.0'",
      "  'zod': '4.0.0'",
      '',
      'minimumReleaseAge: 2880',
      'minimumReleaseAgeExclude:',
      "  - '@linteljs/*'",
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it('keeps the value the file pins for an override the Tree has too', () => {
    const world = [
      'overrides:',
      '  a>b: 0.9.0',
      '',
    ].join('\n');
    const tree = [
      'overrides:',
      "  'a>b': '1.0.0'",
      "  'c>d': '2.0.0'",
      '',
    ].join('\n');
    const merged = pnpmWorkspaceMerge(world, tree);
    const expected = [
      'overrides:',
      '  a>b: 0.9.0',
      "  'c>d': '2.0.0'",
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it.each([
    ['indented', '  '],
    ['unindented', ''],
  ])('adds a release age exclusion at the depth of an %s list', (_, indent) => {
    const world = [
      'minimumReleaseAge: 60',
      'minimumReleaseAgeExclude:',
      `${indent}- '@linteljs/*'`,
      `${indent}- mine`,
      '',
    ].join('\n');
    const tree = [
      'minimumReleaseAge: 2880',
      'minimumReleaseAgeExclude:',
      "  - '@linteljs/*'",
      "  - 'nuxt@4.7.1'",
      '',
    ].join('\n');
    const merged = pnpmWorkspaceMerge(world, tree);
    const expected = [
      'minimumReleaseAge: 60',
      'minimumReleaseAgeExclude:',
      `${indent}- '@linteljs/*'`,
      `${indent}- mine`,
      `${indent}- 'nuxt@4.7.1'`,
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it('drops ignoredBuiltDependencies and prepends allowBuilds to the rest of the file', () => {
    const world = [
      '',
      '',
      '# ignoredBuiltDependencies: none of ours',
      'ignoredBuiltDependencies:',
      '  - sharp',
      '',
      '  - esbuild',
      'linkWorkspacePackages: true',
      '',
    ].join('\n');
    const merged = pnpmWorkspaceMerge(world, SINGLE);
    const expected = [
      'allowBuilds:',
      "  'esbuild': true",
      '# ignoredBuiltDependencies: none of ours',
      'linkWorkspacePackages: true',
      '',
      'minimumReleaseAge: 2880',
      'minimumReleaseAgeExclude:',
      "  - '@linteljs/*'",
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it.each([
    ['its own line', 'ignoredBuiltDependencies: [sharp]'],
    ['an unindented list at the end of the file', 'ignoredBuiltDependencies:\n- sharp'],
  ])('drops ignoredBuiltDependencies in %s', (_, ignored) => {
    const merged = pnpmWorkspaceMerge(`linkWorkspacePackages: true\n${ignored}`, '');

    expect(merged).toBe('linkWorkspacePackages: true\n');
  });

  it('fills a block the file opens and leaves empty', () => {
    const merged = pnpmWorkspaceMerge('overrides:\nlinkWorkspacePackages: true\n', "overrides:\n  'a': '1'\n");

    expect(merged).toBe("overrides:\n  'a': '1'\nlinkWorkspacePackages: true\n");
  });

  it('reads one key in either quotes, a colon inside them included', () => {
    const world = [
      'minimumReleaseAge: 60',
      'minimumReleaseAgeExclude:',
      "  - 'npm:a'",
      '  - "npm:b"',
      '',
    ].join('\n');
    const tree = [
      'minimumReleaseAgeExclude:',
      "  - 'npm:b'",
      "  - 'npm:c'",
      '',
    ].join('\n');
    const merged = pnpmWorkspaceMerge(world, tree);
    const expected = [
      'minimumReleaseAge: 60',
      'minimumReleaseAgeExclude:',
      "  - 'npm:a'",
      '  - "npm:b"',
      "  - 'npm:c'",
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it('writes no second exclusion list beside the one a file with no release age has', () => {
    const merged = pnpmWorkspaceMerge("minimumReleaseAgeExclude:\n  - 'mine'\n", SINGLE);
    const expected = [
      'allowBuilds:',
      "  'esbuild': true",
      'minimumReleaseAgeExclude:',
      "  - '@linteljs/*'",
      "  - 'mine'",
      '',
      'minimumReleaseAge: 2880',
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it('adds no packages, allowBuilds or overrides block the Tree lacks', () => {
    const tree = [
      'minimumReleaseAge: 2880',
      'minimumReleaseAgeExclude:',
      "  - '@linteljs/*'",
      '',
    ].join('\n');
    const merged = pnpmWorkspaceMerge('linkWorkspacePackages: true\n', tree);
    const expected = [
      'linkWorkspacePackages: true',
      '',
      'minimumReleaseAge: 2880',
      'minimumReleaseAgeExclude:',
      "  - '@linteljs/*'",
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it('starts an empty file with the first block the Tree adds', () => {
    const tree = 'minimumReleaseAge: 2880\n';
    const merged = pnpmWorkspaceMerge('\n', tree);

    expect(merged).toBe(tree);
  });

  it('leaves the file as it is when the Tree carries no block', () => {
    const merged = pnpmWorkspaceMerge('linkWorkspacePackages: true', '');

    expect(merged).toBe('linkWorkspacePackages: true\n');
  });
});
