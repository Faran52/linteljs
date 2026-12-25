import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { type Compiled, type CompiledConfig } from '../../../types';

import { refusedOf } from './refusedUtils';

const compiledOf = (options: Share, source = '', isWhole = true): Compiled => {
  const compiled: Compiled = {
    configs: new Map([
      ['tsconfig.json', {
        text: '',
        config: { extends: './gone.json' },
        options,
        isWhole,
      }],
      ['tsconfig.build.json', {
        text: '',
        config: { extends: './tsconfig.json' },
        options,
        isWhole: true,
      }],
    ]),
    sources: new Map([['src/a.ts', source]]),
    hasTypes: false,
  };

  return compiled;
};

it('names what TypeScript 7 drops once, with what to write', () => {
  const compiled = compiledOf({
    baseUrl: '.',
    module: 'CommonJS',
    moduleResolution: 'Node',
    esModuleInterop: true,
  });
  const refused = refusedOf(compiled, compiled.configs);

  expect(refused).toStrictEqual([
    'tsconfig.json sets what TypeScript 7 drops, and 6 takes only with "ignoreDeprecations": "6.0". Change it before '
    + 'you move to 7:\n'
    + '    baseUrl: remove it, start each path in `paths` from the folder it named, such as `./src/*`, and give an '
    + 'import that started at it an entry there\n'
    + '    moduleResolution: write `bundler` where a bundler or Bun reads your imports, and for Node.js `nodenext` '
    + 'with `module: nodenext`',
  ]);
});

it.each<[string, Share, string]>([
  [
    'allowSyntheticDefaultImports',
    { allowSyntheticDefaultImports: false },
    'remove it',
  ],
  [
    'alwaysStrict',
    { alwaysStrict: false },
    'remove it',
  ],
  [
    'downlevelIteration',
    { downlevelIteration: true },
    'remove it',
  ],
  [
    'module',
    { module: 'AMD' },
    'write `esnext` and have a bundler write that format',
  ],
  [
    'module',
    { module: 'None' },
    'write `esnext` and have a bundler write that format',
  ],
  [
    'module',
    { module: 'System' },
    'write `esnext` and have a bundler write that format',
  ],
  [
    'module',
    { module: 'UMD' },
    'write `esnext` and have a bundler write that format',
  ],
  [
    'moduleResolution',
    { moduleResolution: 'Classic' },
    'write `bundler` where a bundler or Bun reads your imports, and for Node.js `nodenext` with `module: nodenext`',
  ],
  [
    'moduleResolution',
    { moduleResolution: 'node10' },
    'write `bundler` where a bundler or Bun reads your imports, and for Node.js `nodenext` with `module: nodenext`',
  ],
  [
    'outFile',
    { outFile: 'a.js' },
    'remove it and have a bundler write the one file',
  ],
  [
    'target',
    { target: 'ES5' },
    'write `es2015` or later, and have a bundler write ES5 where you ship it',
  ],
])('says what to write before TypeScript 7 in the place of %s: %j', (name, set, instead) => {
  const compiled = compiledOf({
    esModuleInterop: true,
    ...set,
  });
  const refused = refusedOf(compiled, compiled.configs);

  expect(refused).toStrictEqual([
    'tsconfig.json sets what TypeScript 7 drops, and 6 takes only with "ignoreDeprecations": "6.0". Change it before '
    + `you move to 7:\n    ${name}: ${instead}`,
  ]);
});

it.each<[string, Share, string]>([
  [
    'charset',
    { charset: 'utf8' },
    'remove it',
  ],
  [
    'importsNotUsedAsValues',
    { importsNotUsedAsValues: 'error' },
    'remove it, or write `verbatimModuleSyntax: true` where you ship ES modules',
  ],
  [
    'importsNotUsedAsValues',
    { importsNotUsedAsValues: 'preserve' },
    'remove it, or write `verbatimModuleSyntax: true` where you ship ES modules',
  ],
  [
    'keyofStringsOnly',
    { keyofStringsOnly: true },
    'remove it, and write `Extract<keyof T, string>` where only a string will do',
  ],
  [
    'noImplicitUseStrict',
    { noImplicitUseStrict: true },
    'remove it',
  ],
  [
    'noStrictGenericChecks',
    { noStrictGenericChecks: true },
    'remove it',
  ],
  [
    'preserveValueImports',
    { preserveValueImports: true },
    'remove it, or write `verbatimModuleSyntax: true` where you ship ES modules',
  ],
  [
    'suppressExcessPropertyErrors',
    { suppressExcessPropertyErrors: true },
    'remove it',
  ],
  [
    'suppressImplicitAnyIndexErrors',
    { suppressImplicitAnyIndexErrors: true },
    'remove it',
  ],
])('says what to write now in the place of %s: %j', (name, set, instead) => {
  const compiled = compiledOf({
    esModuleInterop: true,
    ...set,
  });
  const refused = refusedOf(compiled, compiled.configs);

  expect(refused).toStrictEqual([
    'tsconfig.json sets what TypeScript 6 no longer takes, so its build and typecheck fail until you change it:\n'
    + `    ${name}: ${instead}`,
  ]);
});

it('says that what 6 has dropped already fails', () => {
  const compiled = compiledOf({
    target: 'ES3',
    esModuleInterop: true,
    out: 'a.js',
    keyofStringsOnly: false,
  });
  const refused = refusedOf(compiled, compiled.configs);

  expect(refused).toStrictEqual([
    'tsconfig.json sets what TypeScript 6 no longer takes, so its build and typecheck fail until you change it:\n'
    + '    out: remove it and have a bundler write the one file\n'
    + '    target: write `es2015` or later, and have a bundler write ES5 where you ship it',
  ]);
});

it('says what to add where a base could not be read', () => {
  const compiled = compiledOf({}, '', false);
  const refused = refusedOf(compiled, compiled.configs);

  expect(refused).toHaveLength(1);
  expect(refused[0]).toMatch(/^tsconfig\.json extends a config this run could not read/u);
});

const CALLING = "import * as express from 'express';\nexpress();";

it.each<[string, Share, Share, boolean, string[]]>([
  [
    'what to change before 7, where the run turns the interop off',
    { module: 'commonjs' },
    { esModuleInterop: false },
    true,
    [
      'tsconfig.json sets what TypeScript 7 drops, and 6 takes only with "ignoreDeprecations": "6.0". Change it before '
      + 'you move to 7:\n    esModuleInterop: remove it, and import a CommonJS package that is a function as a '
      + "default: `import x from 'x'`",
      'src/a.ts: calls a package imported with `import * as`, which TypeScript 7 refuses. Before you move to 7, write '
      + "`import x from 'x'` and remove `esModuleInterop: false`, both in one change.",
    ],
  ],
  [
    'that it may fail, where a base could not be read',
    { module: 'commonjs' },
    {},
    false,
    [
      'tsconfig.json extends a config this run could not read, such as one of a package that is not installed. '
      + 'TypeScript 6 leaves out what 5 took where a config says nothing. Where none of them sets these, add `"types": '
      + '["*"]`, `"noUncheckedSideEffectImports": false` for an import of a stylesheet, and the `rootDir` it asks for.',
      'src/a.ts: calls a package imported with `import * as`, which TypeScript 6 refuses where no config sets '
      + "`esModuleInterop: false`. Write `import x from 'x'`.",
    ],
  ],
  [
    'nothing where the project has the interop on',
    { esModuleInterop: true },
    {},
    true,
    [],
  ],
  [
    'nothing where the module turns it on',
    { module: 'preserve' },
    {},
    true,
    [],
  ],
])('says of a call of a whole package %s', (_, options, taken, isWhole, expected) => {
  const compiled = compiledOf(options, CALLING, isWhole);
  const settled = [...compiled.configs]
    .map(([path, config]) => {
      const entry: [string, CompiledConfig] = [path, {
        ...config,
        options: {
          ...options,
          ...taken,
        },
      }];

      return entry;
    });
  const after = new Map(settled);
  const refused = refusedOf(compiled, after);

  expect(refused).toStrictEqual(expected);
});

it('names the option alone where the project turned the interop off', () => {
  const compiled = compiledOf({ esModuleInterop: false }, CALLING);
  const refused = refusedOf(compiled, compiled.configs);

  expect(refused).toHaveLength(1);
  expect(refused[0]).toContain('esModuleInterop: remove it');
});

it('names an option again where a config sets another value than the one it extends', () => {
  const configs = new Map<string, CompiledConfig>([
    ['tsconfig.json', {
      text: '',
      config: {},
      options: { moduleResolution: 'node', esModuleInterop: true },
      isWhole: true,
    }],
    ['tsconfig.old.json', {
      text: '',
      config: { extends: './tsconfig.json' },
      options: { moduleResolution: 'classic', esModuleInterop: true },
      isWhole: true,
    }],
  ]);
  const refused = refusedOf({
    configs,
    sources: new Map(),
    hasTypes: false,
  }, configs);

  expect(refused).toHaveLength(2);
  expect(refused[1]).toContain('tsconfig.old.json sets what TypeScript 7 drops');
});

it('names every file that calls a whole package', () => {
  const compiled: Compiled = {
    ...compiledOf({ module: 'commonjs' }, CALLING, false),
    sources: new Map([['src/a.ts', CALLING], ['src/b.ts', CALLING]]),
  };
  const refused = refusedOf(compiled, compiled.configs);

  const calling = refused.at(-1);

  expect(calling).toContain('src/a.ts, src/b.ts: calls a package');
});

it('says what to change before 7 where one of two configs has the interop turned off', () => {
  const { sources } = compiledOf({}, CALLING);

  const configOf = (options: Share): CompiledConfig => {
    const config: CompiledConfig = {
      text: '',
      config: {},
      options,
      isWhole: true,
    };

    return config;
  };

  const other = configOf({ esModuleInterop: true });
  const configs = new Map([['tsconfig.json', configOf({})], ['tsconfig.app.json', other]]);
  const after = new Map([['tsconfig.json', configOf({ esModuleInterop: false })], ['tsconfig.app.json', other]]);
  const refused = refusedOf({
    configs,
    sources,
    hasTypes: false,
  }, after);
  const calling = refused.at(-1);

  expect(calling).toContain('which TypeScript 7 refuses');
});
