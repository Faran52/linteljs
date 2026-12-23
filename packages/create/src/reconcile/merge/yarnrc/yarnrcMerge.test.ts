import { expect, it } from 'vitest';

import { yarnrcMerge } from './yarnrcMerge';

const TREE = `enableScripts: true
nodeLinker: node-modules
npmPreapprovedPackages:
  - "@linteljs/*"
packageExtensions:
  "nuxt@*":
    peerDependencies:
      vite: "*"
      vue: "*"
  "vue@*":
    dependencies:
      a: "1"
`;

const mergeOf = (world: string, tree = TREE): string => {
  return yarnrcMerge(world, tree, '.yarnrc.yml');
};

it.each([
  ['an empty file', ''],
  ['a file that holds it all', TREE],
])('gives the Tree for %s', (_name, world) => {
  const merged = mergeOf(world);

  expect(merged).toBe(TREE);
});

it('keeps every key, value, comment and depth, and adds the keys and entries the file lacks', () => {
  const merged = mergeOf(`# mine
nodeLinker: pnp # why
npmPreapprovedPackages:
- '@acme/*'

# ext
packageExtensions:
    'nuxt@*':
        peerDependencies:
            vite: ^7 # pinned
    'mine@*':
        dependencies:
            b: "2"

# last
yarnPath: .yarn/yarn.cjs

# end
`);

  expect(merged).toBe(`# mine
nodeLinker: pnp # why
npmPreapprovedPackages:
- '@acme/*'
- "@linteljs/*"

# ext
packageExtensions:
    'nuxt@*':
        peerDependencies:
            vite: ^7 # pinned
            vue: "*"
    'mine@*':
        dependencies:
            b: "2"
    "vue@*":
      dependencies:
        a: "1"

# last
yarnPath: .yarn/yarn.cjs
enableScripts: true

# end
`);
});

it('adds to a list in brackets', () => {
  const merged = mergeOf('npmPreapprovedPackages: ["@acme/*"] # ours\nenableScripts: false\n', `npmPreapprovedPackages:
  - "@linteljs/*"
`);

  expect(merged).toBe('npmPreapprovedPackages: ["@acme/*", "@linteljs/*"] # ours\nenableScripts: false\n');
});

it.each([
  ['bare', 'packageExtensions:'],
  ['empty', 'packageExtensions: {}'],
])('fills a %s mapping', (_name, world) => {
  const merged = mergeOf(world, 'packageExtensions:\n  "a@*":\n    dependencies:\n      b: "1"\n');

  expect(merged).toBe('packageExtensions:\n  "a@*":\n    dependencies:\n      b: "1"\n');
});

it.each([
  ['a value where the Tree has a list', 'npmPreapprovedPackages: ~\n'],
  ['a mapping where the Tree has a list', 'npmPreapprovedPackages:\n  a: b\n'],
])('keeps %s', (_name, world) => {
  const merged = mergeOf(world, 'npmPreapprovedPackages:\n  - "@linteljs/*"\n');

  expect(merged).toBe(world);
});

it('refuses a mapping written in braces, which it cannot add a line to', () => {
  const merging = (): string => {
    return mergeOf('packageExtensions: { "a@*": {} }\n');
  };

  expect(merging).toThrow(new TypeError(
    '.yarnrc.yml keeps packageExtensions in braces: write it one key to a line, and run this again',
  ));
});

it('leaves a line that is no key alone', () => {
  const merged = mergeOf('---\nenableScripts: false\n', 'enableScripts: true\n');

  expect(merged).toBe('---\nenableScripts: false\n');
});
