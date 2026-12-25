import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  configsOf,
  importsTargetsOf,
  nearestJson,
  patternMatch,
  targetsOf,
} from './moduleUtils';

const files = new Map([
  ['package.json', '{"name":"root"}'],
  ['components.json', '{"name":"components"}'],
  ['apps/web/package.json', '{ // comment\n}'],
  ['apps/web/tsconfig.json', '{"compilerOptions":{"paths":{"@ui/*":["./src/ui/*","./src/kit/*"]}}}'],
]);
const configs = configsOf(files);

describe('nearestJson', () => {
  it('finds the closest one that parses, at the directory or above it', () => {
    const found = nearestJson(configs.manifests, 'apps/web/src');

    expect(found).toEqual({
      directory: '.',
      json: { name: 'root' },
    });
  });

  it('finds none above the root', () => {
    const found = nearestJson(configs.tsconfigs, 'src');

    expect(found).toBeUndefined();
  });
});

describe('patternMatch', () => {
  it.each([
    [
      '@ui/*',
      '@ui/button',
      'button',
    ],
    [
      '@pages/*/page',
      '@pages/home/page',
      'home',
    ],
    [
      '@config',
      '@config',
      '',
    ],
    [
      '@ui/*',
      '@api/button',
      undefined,
    ],
    [
      '@ui/*',
      '@ui/',
      '',
    ],
    [
      '@pages/*/page',
      '@pages/page',
      undefined,
    ],
    [
      'ui',
      'utils/ui',
      undefined,
    ],
  ])('matches %s against %s', (pattern, specifier, middle) => {
    const matched = patternMatch(pattern, specifier);

    expect(matched).toBe(middle);
  });
});

describe('targetsOf', () => {
  it.each([
    [
      './button',
      ['apps/web/src/button'],
    ],
    [
      '/src/button',
      ['src/button'],
    ],
    [
      '@ui/button',
      ['apps/web/src/ui/button', 'apps/web/src/kit/button'],
    ],
    [
      'react',
      [],
    ],
  ])('answers what %s can stand for', (specifier, expected) => {
    const targets = targetsOf(configs, 'apps/web/src/main.ts', specifier);

    expect(targets).toEqual(expected);
  });

  it('answers no alias where no tsconfig.json is above the file', () => {
    const targets = targetsOf(configs, 'src/main.ts', '@ui/button');

    expect(targets).toEqual([]);
  });
});

describe('importsTargetsOf', () => {
  const mapped = configsOf(new Map([
    [
      'apps/kit/package.json',
      '{"imports":{"#lib/*":"./src/lib/*","#env":"./src/env.ts","#on/*":{"node":"./src/on/*"}}}',
    ],
  ]));

  it.each([
    [
      '#lib/store.ts',
      ['apps/kit/src/lib/store.ts'],
    ],
    [
      '#env',
      ['apps/kit/src/env.ts'],
    ],
    [
      '#on/server',
      [],
    ],
    [
      'lib/store',
      [],
    ],
  ])('answers what %s stands for', (specifier, expected) => {
    const targets = importsTargetsOf(mapped, 'apps/kit/src/main.ts', specifier);

    expect(targets).toEqual(expected);
  });

  it('answers none where no package.json is above the file', () => {
    const targets = importsTargetsOf(mapped, 'src/main.ts', '#env');

    expect(targets).toEqual([]);
  });
});
