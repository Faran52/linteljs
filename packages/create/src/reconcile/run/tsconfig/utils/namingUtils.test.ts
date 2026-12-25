import { expect, it } from 'vitest';

import { type Tree } from '../../../../verify/constants';
import { type World } from '../../../types';

import {
  builtScripts,
  namingOf,
  packageJsonOf,
} from './namingUtils';

const TREE: Tree = {
  writes: [{
    path: 'package.json',
    content: '{ "scripts": { "check": "b", "typecheck": "tsc --noEmit" } }',
    source: 'assemble/write/package-json',
  }],
  projects: [],
};

const worldOf = (scripts: Record<string, string>): World => {
  const text = JSON.stringify({ scripts });

  return new Map([['package.json', text]]);
};

it('reads a package.json that is not there, or cannot be read, as empty', () => {
  const missing = packageJsonOf(new Map());
  const broken = packageJsonOf(new Map([['package.json', '{']]));

  expect(missing).toStrictEqual({});
  expect(broken).toStrictEqual({});
});

it('has a typecheck read the configs a solution references', () => {
  const text = builtScripts('vue-tsc --noEmit');

  expect(text).toBe('vue-tsc -b --noEmit');
});

it('names what takes the place of a call to the gate it leaves', () => {
  const world = worldOf({
    build: 'npm run check -- --fix',
    check: 'biome ci',
  });
  const { calling, rewritten } = namingOf(TREE, world, null);

  expect(rewritten).toStrictEqual({});

  expect(calling).toStrictEqual([
    'Your build script runs check, which is linteljs\'s now and runs your build in turn, so the two never end. Put '
    + '`biome ci`, which it ran before, in the place of the call.',
  ]);
});

it.each([
  [
    'a solution reads otherwise than ours',
    true,
    { build: 'tsc --noEmit' },
  ],
  [
    'ours repeats',
    false,
    {},
  ],
])('takes in the text of a typecheck that %s', (_, isBuilt, expected) => {
  const world = worldOf({
    build: 'npm run typecheck',
    typecheck: 'tsc --noEmit',
  });
  const { rewritten } = namingOf(TREE, world, null, isBuilt);

  expect(rewritten).toStrictEqual(expected);
});

it('leaves the calls where there is no package.json of ours', () => {
  const world = worldOf({
    build: 'npm run typecheck',
    typecheck: 'tsc',
  });
  const { rewritten } = namingOf({
    ...TREE,
    writes: [],
  }, world, null);

  expect(rewritten).toStrictEqual({});
});

it('takes our typecheck as it is written where nothing says otherwise', () => {
  const world = worldOf({
    build: 'npm run typecheck',
    typecheck: 'tsc --noEmit',
  });
  const { rewritten } = namingOf(TREE, world, null);

  expect(rewritten).toStrictEqual({});
});
