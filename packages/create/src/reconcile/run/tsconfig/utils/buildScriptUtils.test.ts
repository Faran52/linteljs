import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import {
  type BuildNames,
  buildScriptsOf,
  isRootProject,
  projectsOf,
} from './buildScriptUtils';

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

const namesOf = (root: Share): BuildNames => {
  const names: BuildNames = {
    projects: projectsOf(root),
    isApart: (path) => {
      return !isRootProject(path);
    },
  };

  return names;
};

const ROOT = namesOf(rootOf('./app.json', './packages/node', './tsconfig.linteljs.json'));

it.each([
  ['tsc -b', 'tsc -b app.json packages/node'],
  ['tsc -b && vite build', 'tsc -b app.json packages/node && vite build'],
  ['rimraf dist; vue-tsc --build --force', 'rimraf dist; vue-tsc --build app.json packages/node --force'],
  ['tsc -b -w & vite', 'tsc -b app.json packages/node -w & vite'],
  ['pnpm exec tsc -b --noEmit false', 'pnpm exec tsc -b app.json packages/node --noEmit false'],
  ['npx --no-install tsc -b --builders 4', 'npx --no-install tsc -b app.json packages/node --builders 4'],
  ['tsc -b --builders  16', 'tsc -b app.json packages/node --builders  16'],
  ['npm exec -- tsc -b', 'npm exec -- tsc -b app.json packages/node'],
  ['cross-env CI=1 tsc -b', 'cross-env CI=1 tsc -b app.json packages/node'],
  ['./node_modules/.bin/tsc -b', './node_modules/.bin/tsc -b app.json packages/node'],
  ['echo "a" \'b\' || tsc -b', 'echo "a" \'b\' || tsc -b app.json packages/node'],
])('has %s name what the root referenced', (build, expected) => {
  const {
    rewritten,
    named,
    left,
  } = buildScriptsOf({ build }, ROOT, {});

  expect(rewritten).toStrictEqual({ build: expected });
  expect(named).toStrictEqual(['build']);
  expect(left).toStrictEqual([]);
});

it.each([
  'tsc -b .',
  'tsc -b ./',
  'tsc -b ./tsconfig.json',
  'tsc -b app.json tsconfig.json',
  'tsc -b > out.log',
  'tsc -b $FLAGS',
  'tsc -b -v>build.log',
  'tsc -b-w',
  'time tsc -b',
  'tsc --noEmit -b',
  'tsc -b app.json && tsc -b .',
  'dotenv -- tsc -b',
  'concurrently "tsc -b -w" "vite"',
  'sh -c "echo a && tsc -b && vite build"',
  'echo "a && b" || tsc -b',
  'cd packages/node && tsc -b',
  '(cd packages/node && make) && tsc -b',
])('leaves %s as it is, and names it', (build) => {
  const { rewritten, left } = buildScriptsOf({ build }, ROOT, {});

  expect(rewritten).toStrictEqual({});
  expect(left).toStrictEqual(['build']);
});

it.each([
  ['build', 'vite build'],
  ['build', 'tsc -p app.json && rollup -b'],
  ['build', 'tsc -b app.json --force'],
  ['build', 'tsc -b my-app'],
  ['clean', 'tsc -b --clean'],
  ['typecheck', 'tsc -b'],
  ['lint:types', 'tsc -b'],
])('has nothing to say of the %s script %s', (name, script) => {
  const built = buildScriptsOf({ [name]: script }, ROOT, {});

  expect(built).toStrictEqual({
    rewritten: {},
    named: [],
    left: [],
    calls: [],
  });
});

const OURS = {
  check: 'npm run typecheck && npm run build',
  typecheck: 'tsc -b --noEmit',
};

it.each<[string, string, Record<string, string>, string]>([
  [
    'its own text',
    'typecheck',
    { typecheck: 'tsc -p app.json' },
    'tsc -p app.json && vite build',
  ],
  [
    'the configs of its own',
    'typecheck',
    { typecheck: 'tsc -b' },
    'tsc -b app.json packages/node && vite build',
  ],
  [
    'those of one that reads as ours',
    'typecheck',
    OURS,
    'tsc -b app.json packages/node --noEmit && vite build',
  ],
  [
    'what a check ran, and the typecheck in it',
    'check',
    {
      check: 'biome ci && npm run typecheck',
      typecheck: 'tsc -p app.json',
    },
    'biome ci && tsc -p app.json && vite build',
  ],
])('gives a build that runs a script of the gate %s', (_, gate, own, build) => {
  const scripts = {
    ...own,
    build: `npm run ${gate} && vite build`,
  };
  const { rewritten, calls } = buildScriptsOf(scripts, ROOT, OURS);

  expect(rewritten).toStrictEqual({ build });
  expect(calls).toStrictEqual([]);
});

it.each<[string, Record<string, string>, Record<string, string>]>([
  [
    'the project has our text already',
    { typecheck: 'tsc --noEmit' },
    { typecheck: 'tsc --noEmit' },
  ],
  [
    'no script of ours takes its place',
    { typecheck: 'tsc' },
    {},
  ],
  [
    'it has none',
    {},
    OURS,
  ],
])('leaves a call to typecheck where %s', (_, own, ours) => {
  const scripts = {
    ...own,
    build: 'npm run typecheck && vite build',
  };
  const { rewritten, calls } = buildScriptsOf(scripts, null, ours);

  expect(rewritten).toStrictEqual({});
  expect(calls).toStrictEqual([]);
});

it.each(['rebuild', 'build:app'])('leaves a check in %s, which our check does not run', (name) => {
  const scripts = {
    [name]: 'npm run check',
    check: 'biome ci',
  };
  const { rewritten, calls } = buildScriptsOf(scripts, ROOT, OURS);

  expect(rewritten).toStrictEqual({});
  expect(calls).toStrictEqual([]);
});

it('names a call it cannot replace, and leaves the check of a script that is no build', () => {
  const scripts = {
    build: 'run-p typecheck bundle',
    ci: 'npm run check',
    check: 'biome ci',
    typecheck: 'tsc -b',
  };
  const { rewritten, calls } = buildScriptsOf(scripts, ROOT, OURS);

  expect(rewritten).toStrictEqual({});

  expect(calls).toStrictEqual([{
    name: 'build',
    gate: 'typecheck',
    command: 'tsc -b app.json packages/node',
  }]);
});

it.each<[string, Share]>([
  ['no config of the project', rootOf('./tsconfig.linteljs.json')],
  ['no list', { references: 'app.json' }],
  ['a path that needs quotes', rootOf('./my app.json')],
  ['one that needs them beside one that does not', rootOf('./app.json', './my app.json')],
])('leaves the build of a root that references %s', (_, root) => {
  const names = namesOf(root);
  const { rewritten, left } = buildScriptsOf({ build: 'tsc -b' }, names, {});

  expect(rewritten).toStrictEqual({});
  expect(left).toStrictEqual(['build']);
});

it('reads past a reference with no path', () => {
  const projects = projectsOf({ references: [
    {},
    { path: './app.json' },
    'other',
  ] });

  expect(projects).toStrictEqual(['app.json']);
});

it('reads no project where the references are no list', () => {
  const projects = projectsOf({ references: 'app.json' });

  expect(projects).toStrictEqual([]);
});
