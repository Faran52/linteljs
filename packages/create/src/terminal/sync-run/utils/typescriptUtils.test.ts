import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { textOf } from '@utils/contentUtils';

import { type World } from '@reconcile/types';

import { type Tree } from '../../../verify/constants';

import {
  ownRangeOf,
  type TypescriptMove,
  typescriptMoveOf,
} from './typescriptUtils';

const CONFIG = JSON.stringify({
  compilerOptions: {
    module: 'esnext',
    target: 'es2022',
    strict: true,
  },
  include: ['src'],
});

const WORKSPACE = 'pnpm-workspace.yaml';

const catalogOf = (range: string): string => {
  return `catalog:\n  typescript: ${range}\n`;
};

const manifestOf = (packages: Record<string, string>): string => {
  return JSON.stringify({ devDependencies: packages });
};

const OURS = manifestOf({ typescript: '~6.0.3' });

const treeOf = (planned: Record<string, string>, dirs: readonly string[]): Tree => {
  const tree: Tree = {
    writes: Object.entries(planned)
      .map(([path, content]) => {
        const write = {
          path,
          content,
          source: 'project',
        };

        return write;
      }),
    projects: dirs
      .map((dir) => {
        const project = {
          dir,
          shares: [],
        };

        return project;
      }),
  };

  return tree;
};

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-typescript-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

const movedFrom = async (
  files: Record<string, string>,
  planned: Record<string, string>,
  dirs: readonly string[],
): Promise<TypescriptMove> => {
  for (const [path, text] of Object.entries(files)) {
    const folder = posix.dirname(path);

    await mkdir(join(root, folder), { recursive: true });
    await writeFile(join(root, path), text);
  }

  const world: World = new Map(Object.entries(files));

  return await typescriptMoveOf(treeOf(planned, dirs), world, root);
};

const pathsOf = ({ changes }: TypescriptMove): string[] => {
  return changes
    .map(({ path }) => {
      return path;
    });
};

describe('typescriptMoveOf', () => {
  it('helps the configs of each project the one catalog range moves, under its own dir', async () => {
    const shared = manifestOf({ typescript: 'catalog:' });
    const move = await movedFrom({
      'package.json': manifestOf({
        'typescript': 'catalog:',
        '@types/node': '^26.0.0',
      }),
      [WORKSPACE]: catalogOf('~5.9.3'),
      'apps/web/package.json': shared,
      'apps/web/tsconfig.json': CONFIG,
      'packages/core/package.json': shared,
      'packages/core/tsconfig.json': CONFIG,
      'packages/new/package.json': OURS,
      'packages/new/tsconfig.json': CONFIG,
    }, {
      'package.json': shared,
      [WORKSPACE]: catalogOf('~6.0.3'),
      'apps/web/package.json': shared,
      'packages/core/package.json': shared,
      'packages/new/package.json': shared,
    }, [
      'apps/web',
      'packages/core',
      'packages/new',
      'packages/gone',
    ]);

    const paths = pathsOf(move);
    const [first] = move.notices;
    const [change] = move.changes;
    const content = textOf(change?.content);

    expect(paths).toStrictEqual(['apps/web/tsconfig.json', 'packages/core/tsconfig.json']);
    expect(move.stops).toStrictEqual([]);
    expect(content).toContain('"types": [\n      "*"\n    ]');
    expect(first).toContain('apps/web: tsconfig.json keeps your build settings, and gains types.');
  });

  it('reads the TypeScript of the root for a project that lists none, and the types installed there', async () => {
    await mkdir(join(root, 'node_modules/@types'), { recursive: true });

    const move = await movedFrom({
      'package.json': manifestOf({ typescript: '^5.9.0' }),
      'apps/web/package.json': '{}',
      'apps/web/tsconfig.json': CONFIG,
    }, {
      'package.json': OURS,
      'apps/web/package.json': OURS,
    }, ['apps/web']);
    const paths = pathsOf(move);

    expect(paths).toStrictEqual(['apps/web/tsconfig.json']);
  });

  it('helps the config at the root, naming no directory', async () => {
    const world = {
      'package.json': manifestOf({
        'typescript': '^5.9.0',
        '@types/node': '^26.0.0',
      }),
      'tsconfig.json': CONFIG,
    };
    const single = await movedFrom(world, { 'package.json': OURS }, ['.']);
    const shared = await movedFrom(world, { 'package.json': OURS }, []);
    const paths = pathsOf(single);
    const [notice] = single.notices;

    expect(paths).toStrictEqual(['tsconfig.json']);
    expect(notice).toMatch(/^tsconfig\.json keeps your build settings/u);
    expect(shared).toStrictEqual(single);
  });

  it('changes no config that says all TypeScript 6 asks, and none of a single repo on 6', async () => {
    const whole = await movedFrom({
      'package.json': manifestOf({ typescript: '^5.9.0' }),
      'tsconfig.json': CONFIG,
    }, { 'package.json': OURS }, ['.']);
    const current = await movedFrom({
      'package.json': manifestOf({
        'typescript': '~6.0.2',
        '@types/node': '^26.0.0',
      }),
    }, { 'package.json': OURS }, ['.']);
    const none = await movedFrom({ 'package.json': '{}' }, { 'package.json': OURS }, ['.']);
    const nothing: TypescriptMove = {
      stops: [],
      changes: [],
      notices: [],
    };

    expect(whole).toStrictEqual(nothing);
    expect(current).toStrictEqual(nothing);
    expect(none).toStrictEqual(nothing);
  });

  it('leaves a config outside the project that moves', async () => {
    const move = await movedFrom({
      'apps/web/package.json': manifestOf({
        'typescript': '~5.9.3',
        '@types/node': '^26.0.0',
      }),
      'apps/web/tsconfig.json': CONFIG,
      'tools/tsconfig.json': CONFIG,
    }, { 'apps/web/package.json': OURS }, ['apps/web']);
    const paths = pathsOf(move);

    expect(paths).toStrictEqual(['apps/web/tsconfig.json']);
  });

  it('helps a project a pin at the root holds on 5, whatever it lists', async () => {
    const move = await movedFrom({
      'package.json': '{ "overrides": { "typescript": "5.9.3" } }',
      'apps/web/package.json': manifestOf({
        'typescript': '~6.0.3',
        '@types/node': '^26.0.0',
      }),
      'apps/web/tsconfig.json': CONFIG,
    }, {
      'package.json': '{}',
      'apps/web/package.json': OURS,
    }, ['apps/web']);
    const paths = pathsOf(move);

    expect(paths).toStrictEqual(['apps/web/tsconfig.json']);
  });

  it('stops where TypeScript 6 needs a newer framework, naming the project', async () => {
    const { stops } = await movedFrom({
      'package.json': '{}',
      'apps/web/package.json': manifestOf({
        '@angular/build': '^21.1.0',
        '@angular/core': '^21.1.0',
        'typescript': '~5.9.2',
      }),
    }, {
      'package.json': '{}',
      'apps/web/package.json': manifestOf({
        '@angular/build': '~22.3.2',
        '@angular/core': '^22.3.4',
        'typescript': '~6.0.3',
      }),
    }, ['apps/web']);

    expect(stops).toStrictEqual([`apps/web: linteljs needs a newer major version of the framework your app is written \
in, and your code may have to change for it. Nothing was written.
    @angular/core: ^21.1.0 -> ^22.3.4 (@angular/build 22 needs 22.0 or later, and npm refuses to install them together)
  Upgrade it first with its own upgrade guide and run sync again.`]);
  });

  it('leaves a framework that TypeScript 6 does not ask to move', async () => {
    const { stops } = await movedFrom({
      'package.json': manifestOf({
        'react': '^18.3.1',
        'react-router': '^8.5.5',
        'typescript': '~5.9.2',
      }),
    }, {
      'package.json': manifestOf({
        'react': '^19.3.1',
        'react-router': '^8.5.5',
        'typescript': '~6.0.3',
      }),
    }, ['.']);

    expect(stops).toStrictEqual([]);
  });
});

describe('ownRangeOf', () => {
  const HELD: World = new Map([
    ['package.json', manifestOf({ typescript: 'catalog:' })],
    [WORKSPACE, catalogOf('~5.9.3')],
  ]);

  it('gives a single repo a range where its own catalog holds TypeScript 5', () => {
    const read = ownRangeOf(treeOf({ 'package.json': OURS }, ['.']), HELD);
    const text = textOf(read.get('package.json'));

    expect(text).toContain('"typescript": "~5.9.3"');
  });

  it('leaves a catalog this run moves, one past 5 and a project without one', () => {
    const moving = treeOf({ [WORKSPACE]: catalogOf('~6.0.3') }, ['.']);
    const single = treeOf({ 'package.json': OURS }, ['.']);
    const later: World = new Map([...HELD, [WORKSPACE, catalogOf('~7.1.2')]]);
    const plain: World = new Map([['package.json', OURS]]);
    const moved = ownRangeOf(moving, HELD);
    const past = ownRangeOf(single, later);
    const without = ownRangeOf(single, plain);

    expect(moved).toBe(HELD);
    expect(past).toBe(later);
    expect(without).toBe(plain);
  });
});
