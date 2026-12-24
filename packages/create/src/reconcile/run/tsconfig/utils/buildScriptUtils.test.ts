import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { buildScriptsOf } from './buildScriptUtils';

const rootOf = (...paths: string[]): Share => {
  const references = paths
    .map((path) => {
      const reference = { path };

      return reference;
    });
  const root: Share = {
    files: [],
    references,
  };

  return root;
};

const ROOT = rootOf('./app.json', './packages/node', './tsconfig.linteljs.json');

it.each([
  ['tsc -b', 'tsc -b app.json packages/node'],
  ['tsc -b && vite build', 'tsc -b app.json packages/node && vite build'],
  ['rimraf dist; vue-tsc --build --force', 'rimraf dist; vue-tsc --build app.json packages/node --force'],
  ['tsc -b -w & vite', 'tsc -b app.json packages/node -w & vite'],
  ['pnpm exec tsc -b --noEmit false', 'pnpm exec tsc -b app.json packages/node --noEmit false'],
  ['npx --no-install tsc -b --builders 4', 'npx --no-install tsc -b app.json packages/node --builders 4'],
  ['npm exec -- tsc -b', 'npm exec -- tsc -b app.json packages/node'],
  ['cross-env CI=1 tsc -b', 'cross-env CI=1 tsc -b app.json packages/node'],
  ['./node_modules/.bin/tsc -b', './node_modules/.bin/tsc -b app.json packages/node'],
  ['echo "a" \'b\' || tsc -b', 'echo "a" \'b\' || tsc -b app.json packages/node'],
])('has %s name what the root referenced', (build, expected) => {
  const { rewritten, left } = buildScriptsOf({ build }, ROOT);

  expect(rewritten).toStrictEqual({ build: expected });
  expect(left).toStrictEqual([]);
});

it.each([
  'tsc -b .',
  'tsc -b ./',
  'tsc -b ./tsconfig.json',
  'tsc -b app.json tsconfig.json',
  'tsc -b > out.log',
  'tsc -b $FLAGS',
  'tsc --noEmit -b',
  'tsc -b app.json && tsc -b .',
  'dotenv -- tsc -b',
  'concurrently "tsc -b -w" "vite"',
  'sh -c "echo a && tsc -b && vite build"',
  'echo "a && b" || tsc -b',
  'cd packages/node && tsc -b',
  '(cd packages/node && make) && tsc -b',
])('leaves %s as it is, and names it', (build) => {
  const { rewritten, left } = buildScriptsOf({ build }, ROOT);

  expect(rewritten).toStrictEqual({});
  expect(left).toStrictEqual(['build']);
});

it.each([
  ['build', 'vite build'],
  ['build', 'tsc -p app.json && rollup -b'],
  ['build', 'tsc -b app.json --force'],
  ['clean', 'tsc -b --clean'],
  ['typecheck', 'tsc -b'],
  ['lint:types', 'tsc -b'],
])('has nothing to say of the %s script %s', (name, script) => {
  const built = buildScriptsOf({ [name]: script }, ROOT);

  expect(built).toStrictEqual({
    rewritten: {},
    left: [],
  });
});

it.each<[string, Share]>([
  ['no config of the project', rootOf('./tsconfig.linteljs.json')],
  ['no list', { references: 'app.json' }],
  ['a path that needs quotes', rootOf('./my app.json')],
])('leaves the build of a root that references %s', (_, root) => {
  const { rewritten, left } = buildScriptsOf({ build: 'tsc -b' }, root);

  expect(rewritten).toStrictEqual({});
  expect(left).toStrictEqual(['build']);
});

it('reads past a reference with no path', () => {
  const { rewritten } = buildScriptsOf({ build: 'tsc -b' }, { references: [
    {},
    { path: './app.json' },
    'other',
  ] });

  expect(rewritten).toStrictEqual({ build: 'tsc -b app.json' });
});
