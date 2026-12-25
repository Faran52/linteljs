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

import { type TypescriptMove, typescriptMoveOf } from './typescriptUtils';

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

  it('names in one notice the configs of every project whose TypeScript nothing says', async () => {
    const latest = manifestOf({ typescript: 'latest' });
    const files = {
      'package.json': manifestOf({}),
      'apps/web/package.json': latest,
      'apps/web/tsconfig.json': CONFIG,
      'packages/core/package.json': latest,
      'packages/core/tsconfig.json': CONFIG,
    };
    const planned = {
      'apps/web/package.json': OURS,
      'packages/core/package.json': OURS,
    };
    const { changes, notices } = await movedFrom(files, planned, ['apps/web', 'packages/core']);

    expect(changes).toStrictEqual([]);

    expect(notices).toStrictEqual([
      expect.stringContaining('may matter to apps/web/tsconfig.json, packages/core/tsconfig.json, which'),
    ]);
  });

  it('reads the TypeScript installed at the root for a project whose range says none', async () => {
    const files = {
      'package.json': manifestOf({ '@types/node': '^26.0.0' }),
      'node_modules/typescript/package.json': '{ "version": "5.9.3" }',
      'apps/web/package.json': manifestOf({ typescript: 'latest' }),
      'apps/web/tsconfig.json': CONFIG,
    };
    const move = await movedFrom(files, { 'apps/web/package.json': OURS }, ['apps/web']);
    const paths = pathsOf(move);

    expect(paths).toStrictEqual(['apps/web/tsconfig.json']);
    expect(move.notices).not.toContainEqual(expect.stringContaining('Nothing says'));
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

  it.each<[string, Record<string, string>]>([
    ['dependencies', { typescript: '~5.9.3' }],
    ['devDependencies', { typescript: '~5.9.3' }],
    ['devDependencies, by the catalog', { typescript: 'catalog:' }],
  ])('helps a project on 5 in its %s, and on 6 in the other field', async (name, held) => {
    const current = {
      'typescript': '~6.0.3',
      '@types/node': '^26.0.0',
    };
    const isRuntime = name === 'dependencies';
    const manifest = JSON.stringify({
      dependencies: isRuntime ? held : current,
      devDependencies: isRuntime ? current : held,
    });
    const move = await movedFrom({
      'package.json': manifest,
      [WORKSPACE]: catalogOf('~5.9.3'),
      'tsconfig.json': CONFIG,
    }, { 'package.json': OURS }, ['.']);
    const paths = pathsOf(move);

    expect(paths).toStrictEqual(['tsconfig.json']);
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

  it('leaves a project a pin at the root holds on 6, whatever it lists', async () => {
    const move = await movedFrom({
      'package.json': '{ "overrides": { "typescript": "~6.0.3" } }',
      'apps/web/package.json': manifestOf({
        'typescript': '~5.9.3',
        '@types/node': '^26.0.0',
      }),
      'apps/web/tsconfig.json': CONFIG,
    }, {
      'package.json': '{}',
      'apps/web/package.json': OURS,
    }, ['apps/web']);
    const paths = pathsOf(move);

    expect(paths).toStrictEqual([]);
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

  it('helps a project whose named catalog holds 5, and none whose own holds 6', async () => {
    const move = await movedFrom({
      'package.json': '{}',
      [WORKSPACE]: 'catalogs:\n  old: { typescript: ~5.9.3 }\n  new: { typescript: ~6.0.2 }\n',
      'node_modules/typescript/package.json': '{ "version": "5.9.3" }',
      'apps/web/package.json': manifestOf({
        'typescript': 'catalog:old',
        '@types/node': '^26.0.0',
      }),
      'apps/web/tsconfig.json': CONFIG,
      'apps/admin/package.json': manifestOf({
        'typescript': 'catalog:new',
        '@types/node': '^26.0.0',
      }),
      'apps/admin/tsconfig.json': CONFIG,
    }, {
      'package.json': '{}',
      'apps/web/package.json': OURS,
      'apps/admin/package.json': OURS,
    }, ['apps/web', 'apps/admin']);
    const paths = pathsOf(move);

    expect(paths).toStrictEqual(['apps/web/tsconfig.json']);
  });
});
