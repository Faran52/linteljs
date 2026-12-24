import { expect, it } from 'vitest';

import { bunfigMerge } from './bunfigMerge';

const TREE = `[install]
minimumReleaseAge = 172800
minimumReleaseAgeExcludes = ["@linteljs/eslint-config", "nuxt@4.0.0"]
`;

const mergeOf = (world: string): string => {
  return bunfigMerge(world, TREE, 'bunfig.toml');
};

it.each([
  ['an empty file', ''],
  ['a file that holds it all', TREE],
])('gives the Tree for %s', (_name, world) => {
  const merged = mergeOf(world);

  expect(merged).toBe(TREE);
});

it('adds the table after the tables the file has', () => {
  const merged = mergeOf('[test]\ncoverage = true\n\n[install.scopes]\n"@acme" = { token = "t", url = "u" }\n');

  expect(merged).toBe(`[test]
coverage = true

[install.scopes]
"@acme" = { token = "t", url = "u" }

${TREE}`);
});

it('keeps the values and comments of the table, and adds the keys it lacks inside it', () => {
  const merged = mergeOf(`[ install ] # ours
exact = true
'minimumReleaseAge' = 60 # a minute

[test]
coverage = true
`);

  expect(merged).toBe(`[ install ] # ours
exact = true
'minimumReleaseAge' = 60 # a minute
minimumReleaseAgeExcludes = ["@linteljs/eslint-config", "nuxt@4.0.0"]

[test]
coverage = true
`);
});

it('adds the entries a list lacks, over as many lines as it takes', () => {
  const merged = mergeOf(`[install]
minimumReleaseAgeExcludes = [
  "nuxt@3.0.0",
  "nuxt@4.0.0"
]
`);

  expect(merged).toBe(`[install]
minimumReleaseAgeExcludes = [
  "nuxt@3.0.0",
  "nuxt@4.0.0",
  "@linteljs/eslint-config",
]
minimumReleaseAge = 172800
`);
});

it('adds the keys after the last of an indented table, past a comment that looks like one', () => {
  const merged = mergeOf(`[test]
minimumReleaseAge = 1

  [install]
  optional=["a"]
  exact = true
# minimumReleaseAge = 60
`);

  expect(merged).toBe(`[test]
minimumReleaseAge = 1

  [install]
  optional=["a"]
  exact = true
minimumReleaseAge = 172800
minimumReleaseAgeExcludes = ["@linteljs/eslint-config", "nuxt@4.0.0"]
# minimumReleaseAge = 60
`);
});

it('reads no line inside a value as a table or a key', () => {
  const world = `[install]
pairs = [
  ["a"],
  ["b"]
]
exact = true`;
  const merged = mergeOf(world);

  expect(merged).toBe(`${world}
minimumReleaseAge = 172800
minimumReleaseAgeExcludes = ["@linteljs/eslint-config", "nuxt@4.0.0"]`);
});

it('leaves a key the file gives another kind of value, dotted or not', () => {
  const world = `install.minimumReleaseAge=60
install.minimumReleaseAgeExcludes = "nuxt"
`;
  const merged = mergeOf(world);

  expect(merged).toBe(world);
});

it('names the file whose list never closes', () => {
  const merging = (): string => {
    return mergeOf('[install]\nminimumReleaseAgeExcludes = [\n');
  };

  expect(merging).toThrow(new SyntaxError('bunfig.toml opens a list it never closes'));
});

it('fills a table with no key and no last newline', () => {
  const merged = mergeOf('[install]');

  expect(merged).toBe(TREE.trimEnd());
});

it('joins dotted keys, since TOML opens a table once', () => {
  const merged = mergeOf('install.exact = true\nsmol = true\n');

  expect(merged).toBe(`install.exact = true
install.minimumReleaseAge = 172800
install.minimumReleaseAgeExcludes = ["@linteljs/eslint-config", "nuxt@4.0.0"]
smol = true
`);
});

it('refuses a table written in braces, which no other line can join', () => {
  const merging = (): string => {
    return mergeOf('install = { exact = true }\n');
  };

  expect(merging).toThrow(new TypeError(
    'bunfig.toml keeps install in braces: write it as a [install] table, and run this again',
  ));
});
