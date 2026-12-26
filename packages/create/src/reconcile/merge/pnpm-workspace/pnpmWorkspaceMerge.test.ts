import {
  describe,
  expect,
  it,
} from 'vitest';

import { pnpmWorkspaceMerge, supersededIn } from './pnpmWorkspaceMerge';

const PATH = 'pnpm-workspace.yaml';

const mergeOf = (world: string, tree: string): string => {
  return pnpmWorkspaceMerge(world, tree, PATH);
};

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
    const merged = mergeOf('', TREE);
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

  it('keeps the file blocks, values and order, adding each entry it lacks before the first that sorts after', () => {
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
    const merged = mergeOf(world, TREE);
    const expected = [
      'catalog:',
      "  'vite': '7.0.0'",
      'packages:',
      "  - 'libs/*'",
      'allowBuilds:',
      "  'esbuild': true",
      "  'sharp': false",
      '  core-js: true',
      'minimumReleaseAge: 60',
      'overrides:',
      "  'a>b': '1.0.0'",
      "  'x': '1'",
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it('merges the catalog as a union of entries in the order of the file, the Tree winning a shared key', () => {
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
    const merged = mergeOf(world, tree);
    const expected = [
      'catalog:',
      "  'eslint': '10.0.0'",
      "  'zod': '4.0.0'",
      "  'vite': '7.0.0'",
      '  react: 19.0.0',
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
    const merged = mergeOf(world, tree);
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
    const merged = mergeOf(world, tree);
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

  it('sorts the release age exclusions it adds in one place', () => {
    const world = 'minimumReleaseAge: 60\nminimumReleaseAgeExclude:\n  - zod\n';
    const merged = mergeOf(world, 'minimumReleaseAgeExclude:\n  - vite\n  - nuxt\n');

    expect(merged).toBe('minimumReleaseAge: 60\nminimumReleaseAgeExclude:\n  - nuxt\n  - vite\n  - zod\n');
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
    const merged = mergeOf(world, SINGLE);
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
    ['brackets over several lines', 'ignoredBuiltDependencies: [\n  sharp,\n]'],
  ])('drops ignoredBuiltDependencies in %s', (_, ignored) => {
    const merged = mergeOf(`linkWorkspacePackages: true\n${ignored}`, '');

    expect(merged).toBe('linkWorkspacePackages: true\n');
  });

  it('fills a block the file opens and leaves empty', () => {
    const merged = mergeOf('overrides:\nlinkWorkspacePackages: true\n', "overrides:\n  'a': '1'\n");

    expect(merged).toBe("overrides:\n  'a': '1'\nlinkWorkspacePackages: true\n");
  });

  it('leaves a key the file gives a plain value as it is', () => {
    const world = 'overrides: ~\nlinkWorkspacePackages: true\n';
    const merged = mergeOf(world, "overrides:\n  'a': '1'\n");

    expect(merged).toBe(world);
  });

  it.each(['# mine', '&shared'])('joins the entries under a key with %s beside it', (beside) => {
    const merged = mergeOf(`catalog: ${beside}\n  'a': '1'\n`, "catalog:\n  'a': '2'\n");

    expect(merged).toBe(`catalog: ${beside}\n  'a': '2'\n`);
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
    const merged = mergeOf(world, tree);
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

  const GROUPED = [
    '# ours',
    'packages:',
    '  # what ships',
    "  - 'apps/*'",
    '',
    "  - 'libs/*'",
    '',
    'catalogs:',
    '  legacy:',
    '    react: 18.0.0',
    '',
    '    # with react',
    '    zod: 3.0.0',
    '',
    '# held to what we ship',
    'catalog:',
    '  # waits for the forms',
    '  zod: 4.0.0 # see 12',
    '',
    '  # tools',
    '  vite: 6.0.0',
    '',
    '  react: 19.0.0',
    '  # typescript: 7.0.0',
    '',
    'allowBuilds:',
    '  sharp: false',
    '',
    '  # slow',
    '  core-js: true',
    '',
    'minimumReleaseAge: 60',
    'minimumReleaseAgeExclude:',
    "  - 'mine'",
    '',
    '  # nightly',
    "  - 'nuxt'",
    '',
    'overrides:',
    "  'x': '1'",
    '',
    '  # broken above',
    "  'y': '1'",
    '',
    '# end',
    '',
  ].join('\n');

  const GROUPED_TREE = [
    'packages:',
    "  - 'apps/*'",
    '',
    'catalog:',
    "  'eslint': '10.0.0'",
    "  'vite': '7.0.0'",
    "  'zod': '4.0.0'",
    "  'zustand': '5.0.0'",
    '',
    'allowBuilds:',
    "  'core-js': true",
    "  'unrs-resolver': true",
    '',
    'minimumReleaseAge: 2880',
    'minimumReleaseAgeExclude:',
    "  - '@linteljs/*'",
    "  - 'nuxt'",
    '',
    'overrides:',
    "  'a>b': '1.0.0'",
    "  'x': '2'",
    '',
  ].join('\n');

  it('keeps each blank line in its place and each comment with its entry, in every block', () => {
    const merged = mergeOf(GROUPED, GROUPED_TREE);
    const expected = [
      '# ours',
      'packages:',
      '  # what ships',
      "  - 'apps/*'",
      '',
      "  - 'libs/*'",
      '',
      'catalogs:',
      '  legacy:',
      '    react: 18.0.0',
      '',
      '    # with react',
      '    zod: 3.0.0',
      '',
      '# held to what we ship',
      'catalog:',
      "  'eslint': '10.0.0'",
      '  # waits for the forms',
      "  'zod': '4.0.0' # see 12",
      '',
      '  # tools',
      "  'vite': '7.0.0'",
      '',
      '  react: 19.0.0',
      "  'zustand': '5.0.0'",
      '  # typescript: 7.0.0',
      '',
      'allowBuilds:',
      '  sharp: false',
      '',
      '  # slow',
      '  core-js: true',
      "  'unrs-resolver': true",
      '',
      'minimumReleaseAge: 60',
      'minimumReleaseAgeExclude:',
      "  - '@linteljs/*'",
      "  - 'mine'",
      '',
      '  # nightly',
      "  - 'nuxt'",
      '',
      'overrides:',
      "  'a>b': '1.0.0'",
      "  'x': '1'",
      '',
      '  # broken above',
      "  'y': '1'",
      '',
      '# end',
      '',
    ].join('\n');

    expect(merged).toBe(expected);
  });

  it('changes nothing in a file it merged before', () => {
    const merged = mergeOf(GROUPED, GROUPED_TREE);
    const again = mergeOf(merged, GROUPED_TREE);

    expect(again).toBe(merged);
  });

  it('replaces a catalog version the file folds onto the next line', () => {
    const merged = mergeOf('catalog:\n  vite:\n    6.0.0\n\n  zod: 4.0.0\n', "catalog:\n  'vite': '7.0.0'\n");

    expect(merged).toBe("catalog:\n  'vite': '7.0.0'\n\n  zod: 4.0.0\n");
  });

  it('reads a block under a quoted key', () => {
    const merged = mergeOf("'catalog':\n  zod: 4.0.0\n", "catalog:\n  'vite': '7.0.0'\n");

    expect(merged).toBe("'catalog':\n  'vite': '7.0.0'\n  zod: 4.0.0\n");
  });

  it('writes no second exclusion list beside the one a file with no release age has', () => {
    const merged = mergeOf("minimumReleaseAgeExclude:\n  - 'mine'\n", SINGLE);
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
    const merged = mergeOf('linkWorkspacePackages: true\n', tree);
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
    const merged = mergeOf('\n', tree);

    expect(merged).toBe(tree);
  });

  it('leaves the file as it is when the Tree carries no block', () => {
    const merged = mergeOf('linkWorkspacePackages: true', '');

    expect(merged).toBe('linkWorkspacePackages: true\n');
  });

  it.each([
    'allowBuilds',
    'catalog',
    'overrides',
  ])('opens and fills an empty %s mapping', (key) => {
    const world = `${key}: {} # mine\nlinkWorkspacePackages: true\n`;
    const merged = mergeOf(world, `${key}:\n  'a': '1'\n`);

    expect(merged).toBe(`${key}:  # mine\n  'a': '1'\nlinkWorkspacePackages: true\n`);
  });

  it.each([
    [
      'an empty list',
      '[]',
      '["@linteljs/*"]',
    ],
    [
      'a list',
      "['mine'] # ours",
      '[\'mine\', "@linteljs/*"] # ours',
    ],
    [
      'a list over several lines',
      "[\n  'mine'\n]",
      '[\n  \'mine\',\n  "@linteljs/*",\n]',
    ],
  ])('adds a release age exclusion to %s in brackets', (_, list, filled) => {
    const world = `minimumReleaseAge: 60\nminimumReleaseAgeExclude: ${list}\nlinkWorkspacePackages: true\n`;
    const merged = mergeOf(world, "minimumReleaseAgeExclude:\n  - '@linteljs/*'\n");

    expect(merged)
      .toBe(`minimumReleaseAge: 60\nminimumReleaseAgeExclude: ${filled}\nlinkWorkspacePackages: true\n`);
  });

  it.each([
    'allowBuilds',
    'catalog',
    'overrides',
  ])('refuses %s written in braces', (key) => {
    const merging = (): string => {
      return mergeOf(`${key}: { b: '2' }\n`, `${key}:\n  'a': '1'\n`);
    };

    expect(merging).toThrow(new TypeError(
      `pnpm-workspace.yaml keeps ${key} in braces: write it one key to a line, and run this again`,
    ));
  });
});

describe('supersededIn', () => {
  it.each([
    ['one line', 'ignoredBuiltDependencies: [sharp, "@swc/core"] # slow'],
    ['brackets over several lines', 'ignoredBuiltDependencies: [\n  sharp,\n  "@swc/core",\n]'],
    ['a list', 'ignoredBuiltDependencies: # slow\n  - sharp # too\n\n  - "@swc/core"\nnodeLinker: hoisted'],
    ['an unindented list', "ignoredBuiltDependencies:\n- sharp\n- '@swc/core'\n"],
  ])('reads the builds the merge drops from %s', (_, ignored) => {
    const dropped = supersededIn(`linkWorkspacePackages: true\n${ignored}`, PATH);

    expect(dropped).toStrictEqual(['sharp', '@swc/core']);
  });

  it('reads nothing where the file ignores no build', () => {
    const dropped = supersededIn(TREE, PATH);

    expect(dropped).toBeUndefined();
  });
});
