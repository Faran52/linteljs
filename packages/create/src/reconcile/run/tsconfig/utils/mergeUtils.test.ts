import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Share, shareOf } from '@assemble/utils/shareUtils';

import {
  changedOptionsOf,
  coveringOf,
  extendsRoot,
  strictOf,
  toolingOf,
  withTooling,
} from './mergeUtils';

const BASE: Share = {
  compilerOptions: {
    strict: true,
    noEmit: true,
    lib: ['esnext'],
    paths: { '@lib/*': ['./src/lib/*'] },
  },
};

const OURS = ['eslint.config.ts', 'scripts/check.ts'];

const ALIASES: Share = { '@lib/*': ['./src/lib/*'] };

const strictAt = (path: string, config: Share, base: Share = BASE): Share => {
  const configs = new Map([[path, config]]);

  return strictOf(configs, path, config, base, OURS, ALIASES);
};

describe('strictOf', () => {
  it('adds the checks alone, and keeps the options and lists that decide the build', () => {
    const library: Share = {
      compilerOptions: {
        strict: false,
        outDir: 'dist',
      },
      include: ['src'],
    };
    const strict = strictAt('tsconfig.json', library);

    expect(strict).toStrictEqual({
      compilerOptions: {
        strict: true,
        outDir: 'dist',
      },
      include: ['src'],
    });
  });

  it('leaves our files out of a config that takes everything, beside what TypeScript leaves out itself', () => {
    const wide: Share = {
      compilerOptions: {
        outDir: './dist',
        declarationDir: 'types',
      },
    };
    const root = strictAt('tsconfig.json', wide);
    const nested = strictAt('app/tsconfig.json', {
      compilerOptions: { outDir: 'out' },
      include: ['..'],
    });
    const listed = strictAt('tsconfig.json', { exclude: ['node_modules', 'demo'] });

    expect(root['exclude']).toStrictEqual([
      'node_modules',
      'dist',
      'types',
      'eslint.config.ts',
      'scripts/check.ts',
      'plugins/linteljs',
    ]);

    expect(nested['exclude']).toStrictEqual([
      '../node_modules',
      'out',
      '../eslint.config.ts',
      '../scripts/check.ts',
      '../plugins/linteljs',
    ]);

    expect(listed['exclude']).toStrictEqual([
      'node_modules',
      'demo',
      'eslint.config.ts',
      'scripts/check.ts',
      'plugins/linteljs',
    ]);
  });

  it('leaves out an output folder named from the config\'s own', () => {
    const strict = strictAt('app/tsconfig.json', {
      compilerOptions: {
        outDir: '${configDir}/../dist',
        declarationDir: '${configDir}/types',
      },
      include: ['..'],
    });

    expect(strict['exclude']).toStrictEqual([
      '../node_modules',
      '../dist',
      'types',
      '../eslint.config.ts',
      '../scripts/check.ts',
      '../plugins/linteljs',
    ]);
  });

  it('changes nothing in a config with no check to gain and no file of ours', () => {
    const plain: Share = { include: ['test'] };
    const strict = strictAt('tsconfig.json', plain, {});

    expect(strict).toStrictEqual(plain);
  });

  it.each<[string, string, Share, Share | undefined]>([
    [
      'beside its own',
      'tsconfig.json',
      {
        compilerOptions: {
          noEmit: true,
          paths: { '@/*': ['./src/*'] },
        },
      },
      {
        '@/*': ['./src/*'],
        ...ALIASES,
      },
    ],
    [
      'to one with none',
      'tsconfig.json',
      {
        compilerOptions: {
          noEmit: true,
          baseUrl: './',
        },
      },
      ALIASES,
    ],
    [
      'to one that names its own folder',
      'tsconfig.json',
      {
        compilerOptions: {
          noEmit: true,
          baseUrl: '${configDir}',
        },
      },
      ALIASES,
    ],
    [
      'to one that names the folder of its source',
      'tsconfig.json',
      {
        compilerOptions: { noEmit: true },
        include: ['src'],
      },
      ALIASES,
    ],
    [
      'not to one that emits',
      'tsconfig.json',
      {},
      undefined,
    ],
    [
      'not over those it may inherit',
      'tsconfig.json',
      {
        extends: './.nuxt/tsconfig.json',
        compilerOptions: { noEmit: true },
      },
      undefined,
    ],
    [
      'beside its own in one that extends another',
      'tsconfig.json',
      {
        extends: './base.json',
        compilerOptions: {
          noEmit: true,
          paths: { '@/*': ['./src/*'] },
        },
      },
      {
        '@/*': ['./src/*'],
        ...ALIASES,
      },
    ],
    [
      'not where they start from another folder',
      'tsconfig.json',
      {
        compilerOptions: {
          noEmit: true,
          baseUrl: 'src',
        },
      },
      undefined,
    ],
    [
      'not to a config in a folder',
      'app/tsconfig.json',
      {
        compilerOptions: { noEmit: true },
        include: ['../src'],
      },
      undefined,
    ],
    [
      'not to a config with no source',
      'tsconfig.json',
      {
        compilerOptions: { noEmit: true },
        include: ['vite.config.ts'],
      },
      undefined,
    ],
  ])('gives our aliases %s', (_, path, config, expected) => {
    const strict = strictAt(path, config);
    const { strict: isStrict, paths } = shareOf(strict, 'compilerOptions');

    expect(isStrict).toBe(true);
    expect(paths).toStrictEqual(expected);
  });

  it('adds no empty list of aliases', () => {
    const config: Share = { compilerOptions: { noEmit: true } };
    const configs = new Map([['tsconfig.json', config]]);
    const { compilerOptions } = strictOf(configs, 'tsconfig.json', config, BASE, [], {});

    expect(compilerOptions).not.toHaveProperty('paths');
  });
});

it('tells a config that extends the root one', () => {
  const does = extendsRoot('tsconfig.app.json', { extends: './tsconfig.json' });
  const doesNot = extendsRoot('tsconfig.app.json', { extends: './base.json' });

  expect(does).toBe(true);
  expect(doesNot).toBe(false);
});

it.each<[string, Share]>([
  ['none', {}],
  ['a list no config can hold', { references: 'app' }],
])('references the config of our files once, beside %s', (_, config) => {
  const once = withTooling(config);
  const twice = withTooling(once);

  expect(once['references']).toStrictEqual([{ path: './tsconfig.linteljs.json' }]);
  expect(twice).toBe(once);
});

describe('toolingOf', () => {
  it('holds our scripts and the root configs nobody else names, and emits to a cache', () => {
    const configs = new Map<string, Share>([['tsconfig.json', {
      files: ['vite.config.ts'],
      include: ['src', 'vitest.config.mts'],
    }]]);
    const tooling = toolingOf(BASE, OURS, ['tsconfig.json'], configs);

    expect(tooling).toStrictEqual({
      compilerOptions: {
        strict: true,
        lib: ['esnext'],
        composite: true,
        emitDeclarationOnly: true,
        outDir: './node_modules/.cache/linteljs/types',
        types: ['node'],
      },
      include: [
        '*.config.ts',
        '*.config.mts',
        'scripts/check.ts',
      ],
      exclude: ['vite.config.ts', 'vitest.config.mts'],
    });
  });

  it('leaves out the root configs alone, by their names', () => {
    const configs = new Map<string, Share>([['tsconfig.json', {
      include: [
        'app/vite.config.ts',
        'demo.config.tsx',
        'vite.config.ts',
      ],
    }]]);
    const { exclude } = toolingOf(BASE, OURS, ['tsconfig.json'], configs);

    expect(exclude).toStrictEqual(['vite.config.ts']);
  });

  it('holds our files alone where one of two configs takes every root config', () => {
    const configs = new Map<string, Share>([
      ['tsconfig.app.json', {}],
      ['tsconfig.node.json', { include: ['vite.config.ts'] }],
    ]);
    const { include } = toolingOf(BASE, OURS, [...configs.keys()], configs);

    expect(include).toStrictEqual(OURS);
  });

  it('takes no option that only the source of a starter needs', () => {
    const base: Share = {
      compilerOptions: {
        importHelpers: true,
        jsx: 'preserve',
        jsxImportSource: 'solid-js',
        plugins: [{ name: 'next' }],
        strict: true,
      },
    };
    const { compilerOptions } = toolingOf(base, OURS, ['tsconfig.app.json'], new Map());

    expect(compilerOptions).toStrictEqual({
      strict: true,
      noEmit: true,
      types: ['node'],
    });
  });

  it('holds our files alone beside a config that takes every root config, and emits nothing under a solution', () => {
    const configs = new Map<string, Share>([['tsconfig.app.json', {}]]);
    const tooling = toolingOf(BASE, OURS, ['tsconfig.app.json'], configs);

    expect(tooling).toStrictEqual({
      compilerOptions: {
        strict: true,
        lib: ['esnext'],
        noEmit: true,
        types: ['node'],
      },
      include: OURS,
    });
  });
});

describe('coveringOf', () => {
  const TOOLING: Share = {
    compilerOptions: {
      composite: true,
      emitDeclarationOnly: true,
      esModuleInterop: true,
      lib: ['esnext'],
      types: ['node'],
    },
    include: ['*.config.ts'],
    exclude: ['vite.config.ts'],
  };

  it('reads the files under the options of the config beside them, and keeps its own output', () => {
    const configs = new Map<string, Share>([
      ['tsconfig.app.json', {
        extends: './base.json',
        compilerOptions: { types: ['vite/client'] },
      }],
      ['base.json', {
        compilerOptions: {
          lib: [
            'es2022',
            1,
            'webworker',
          ],
          types: ['other'],
        },
      }],
    ]);
    const covering = coveringOf(TOOLING, ['tests/**/*'], 'tsconfig.app.json', configs, ['jest']);

    expect(covering).toStrictEqual({
      extends: './tsconfig.app.json',
      compilerOptions: {
        composite: true,
        declaration: true,
        declarationDir: null,
        emitDeclarationOnly: true,
        isolatedDeclarations: false,
        lib: [
          'esnext',
          'es2022',
          'webworker',
        ],
        noEmit: false,
        outFile: null,
        rootDir: null,
        tsBuildInfoFile: './node_modules/.cache/linteljs/types/tsconfig.linteljs.tsbuildinfo',
        types: ['node', 'vite/client'],
      },
      files: [],
      include: ['*.config.ts', 'tests/**/*'],
      exclude: ['vite.config.ts'],
    });
  });

  it('spells out what TypeScript takes by itself where the project lists neither', () => {
    const tooling: Share = { compilerOptions: { noEmit: true } };
    const covering = coveringOf(tooling, ['tests/**/*'], 'tsconfig.json', new Map([['tsconfig.json', {}]]), ['jest']);

    expect(covering).toMatchObject({
      compilerOptions: {
        composite: false,
        emitDeclarationOnly: false,
        lib: ['dom', 'dom.iterable'],
        noEmit: true,
        types: ['node', 'jest'],
      },
      include: ['tests/**/*'],
      exclude: [],
    });
  });
});

it('names the options that changed', () => {
  const names = changedOptionsOf({
    compilerOptions: {
      strict: false,
      lib: ['esnext'],
    },
  }, {
    compilerOptions: {
      lib: ['esnext'],
      strict: true,
      noEmit: true,
    },
  });

  expect(names).toStrictEqual(['strict', 'noEmit']);
});
