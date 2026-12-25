import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { type Tree } from '../../../../verify/constants';
import { type Tsconfigs } from '../../../types';

import { splitOf } from './splitUtils';

interface Project {
  root?: Share;
  bases?: Record<string, Share>;
  build?: string | null;
  listed?: Tsconfigs['listed'];
  isToolingHeld?: boolean;
  outside?: string[];
}

const TREE: Tree = {
  writes: [],
  projects: [],
};

const ROOT: Share = { include: ['src'] };

const OUTSIDE = ['tests/**/*'];

const splitWith = (script: string, {
  root = ROOT,
  bases = {},
  build = null,
  listed = [],
  isToolingHeld = false,
  outside = OUTSIDE,
}: Project = {}) => {
  const manifest = JSON.stringify({ scripts: { build: script } });

  return splitOf({
    tree: TREE,
    world: new Map([['package.json', manifest]]),
    tsconfigs: {
      texts: new Map(),
      folders: new Set(),
      listed,
      build,
    },
    configs: new Map([['tsconfig.json', root], ...Object.entries(bases)]),
    root,
    outside,
    isToolingHeld,
  });
};

it.each<[string, Share, string | undefined]>([
  [
    'no output folder',
    {},
    './tsconfig.tsbuildinfo',
  ],
  [
    'a root folder alone',
    { rootDir: 'src' },
    './tsconfig.tsbuildinfo',
  ],
  [
    'an output folder',
    { outDir: '${configDir}/dist' },
    './dist/tsconfig.tsbuildinfo',
  ],
  [
    'both',
    {
      outDir: './dist/out',
      rootDir: './src',
    },
    './dist/tsconfig.tsbuildinfo',
  ],
  [
    'a record of its own',
    { tsBuildInfoFile: 'cache/a' },
    undefined,
  ],
  [
    'one output file',
    { outFile: 'all.js' },
    undefined,
  ],
])('keeps the build record where a root with %s has it', (_, compilerOptions, record) => {
  const { split } = splitWith('tsc -b', { root: { compilerOptions } });
  const expected = record === undefined ? {} : { compilerOptions: { tsBuildInfoFile: record } };

  expect(split).toStrictEqual({
    extends: './tsconfig.json',
    ...expected,
  });
});

it.each([
  [
    'its own',
    'out',
    './config/out/tsconfig.tsbuildinfo',
  ],
  [
    'the root\'s',
    '${configDir}/out',
    './out/tsconfig.tsbuildinfo',
  ],
])('reads the output folder of a config the root extends from %s', (_, outDir, tsBuildInfoFile) => {
  const { split } = splitWith('tsc -b', {
    root: { extends: './config/base.json' },
    bases: { 'config/base.json': { compilerOptions: { outDir } } },
  });

  expect(split).toMatchObject({ compilerOptions: { tsBuildInfoFile } });
});

it.each<[string, Share['references'], Share]>([
  [
    'the project\'s own',
    [{ path: './core' }, { path: './tsconfig.linteljs.json' }],
    { references: [{ path: './core' }] },
  ],
  [
    'none where only ours is there',
    [{ path: './tsconfig.linteljs.json' }],
    {},
  ],
  [
    'none where they are no list',
    './core',
    {},
  ],
])('references %s', (_, references = [], expected) => {
  const root: Share = {
    compilerOptions: { outFile: 'all.js' },
    references,
  };
  const { split } = splitWith('tsc -b', { root });

  expect(split).toStrictEqual({
    extends: './tsconfig.json',
    ...expected,
  });
});

it.each<[string, string, string | null]>([
  [
    'names the root',
    'tsc -b tsconfig.json',
    null,
  ],
  [
    'names another config',
    'tsc -b tsconfig.other.json',
    null,
  ],
  [
    'is bare beside a config of the project\'s',
    'tsc -b',
    '{ "include": ["src"] }',
  ],
  [
    'names one that references the root',
    'tsc -b tsconfig.build.json',
    '{ "references": [{ "path": "." }] }',
  ],
])('leaves the root as it was where a build %s', (_, script, build) => {
  const {
    builders,
    covered,
    naming,
    split,
  } = splitWith(script, { build });

  expect(builders).toStrictEqual(['build']);
  expect(covered).toStrictEqual([]);
  expect(naming.rewritten).toStrictEqual({});
  expect(split).toBeNull();
});

it.each<[string, string, Project]>([
  [
    'that builds no reference',
    'tsc',
    {},
  ],
  [
    'that names its own build config',
    'tsc -b ./tsconfig.build.json',
    { build: '{ "include": ["src"] }' },
  ],
  [
    'that only references others',
    'tsc -b',
    {
      root: {
        files: [],
        references: [{ path: './app.json' }],
      },
    },
  ],
])('covers what is outside a root %s, with no config for the build', (_, script, project) => {
  const { covered, split } = splitWith(script, project);

  expect(covered).toBe(OUTSIDE);
  expect(split).toBeNull();
});

it('takes the config of an earlier run for its own', () => {
  const { split } = splitWith('tsc -b');
  const { naming, split: again } = splitWith('tsc -b', { build: JSON.stringify(split) });

  expect(naming.rewritten).toStrictEqual({ build: 'tsc -b tsconfig.build.json' });
  expect(again).toStrictEqual(split);
});

it('splits nothing where the root holds all of ours and the rest', () => {
  const {
    isHeld,
    naming,
    split,
  } = splitWith('tsc -b', {
    isToolingHeld: true,
    outside: [],
  });

  expect(isHeld).toBe(true);
  expect(naming.rewritten).toStrictEqual({});
  expect(split).toBeNull();
});

it('covers nothing it could not list, and keeps our files from the build', () => {
  const {
    builders,
    covered,
    split,
  } = splitWith('tsc -b', { listed: null });

  expect(builders).toStrictEqual([]);
  expect(covered).toStrictEqual([]);
  expect(split).not.toBeNull();
});

it.each<[string, string[]]>([
  ['tsc -b app.json --force', []],
  ['tsc -b tsconfig.json', ['build']],
])('says of a solution whether %s builds the root', (script, expected) => {
  const { naming } = splitWith(script, {
    root: {
      files: [],
      references: [{ path: './app.json' }],
    },
  });

  expect(naming.left).toStrictEqual(expected);
});
