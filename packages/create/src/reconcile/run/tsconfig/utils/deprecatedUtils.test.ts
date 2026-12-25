import { expect, it } from 'vitest';

import { type Share, shareOf } from '@assemble/utils/shareUtils';

import { type CompiledConfig } from '../../../types';
import { DEPRECATED_OPTIONS } from '../constants';

import {
  droppedIn,
  ignoringOf,
  withIgnoring,
} from './deprecatedUtils';

// Each config's own options, then those it inherits.
type Given = readonly [config: Share, inherited?: Share];

const BASE = 'tsconfig.base.json';

const ROOT = 'tsconfig.json';

const OLD: Share = { baseUrl: '.' };

const RAISED: Share = { ignoreDeprecations: '6.0' };

const BEHIND: Share = { ignoreDeprecations: '5.0' };

const ignoringIn = (given: Record<string, Given>): string[] => {
  const entries = Object.entries(given)
    .map(([path, [config, inherited = {}]]) => {
      const compiled: CompiledConfig = {
        text: '',
        config,
        options: {
          ...inherited,
          ...shareOf(config, 'compilerOptions'),
        },
        isWhole: true,
      };
      const entry: [string, CompiledConfig] = [path, compiled];

      return entry;
    });
  const configs = new Map(entries);

  return ignoringOf(configs);
};

it.each<[string, Share, string[]]>([
  [
    'one of any value',
    { downlevelIteration: false },
    ['downlevelIteration'],
  ],
  [
    'one of a value it lists, in any case',
    { moduleResolution: 'Node' },
    ['moduleResolution'],
  ],
  [
    'none of another value',
    {
      esModuleInterop: true,
      target: 'es2020',
    },
    [],
  ],
  [
    'none unset by null',
    { baseUrl: null },
    [],
  ],
])('finds %s', (_, options, expected) => {
  const names = droppedIn(options, DEPRECATED_OPTIONS)
    .map(({ name }) => {
      return name;
    });

  expect(names).toStrictEqual(expected);
});

it.each<[string, Record<string, Given>, string[]]>([
  [
    'where it is set, and not in what extends that',
    {
      [BASE]: [{ compilerOptions: OLD }],
      [ROOT]: [{ extends: `./${BASE}` }, OLD],
    },
    [BASE],
  ],
  [
    'over an older one, there and where that is said again',
    {
      [BASE]: [{
        compilerOptions: {
          ...OLD,
          ...BEHIND,
        },
      }],
      [ROOT]: [{
        extends: `./${BASE}`,
        compilerOptions: BEHIND,
      }, OLD],
    },
    [BASE, ROOT],
  ],
  [
    'where only a package or a file of another name sets it',
    { [ROOT]: [{ extends: '@old/tsconfig/base.json' }, OLD] },
    [ROOT],
  ],
  [
    'where a file that is not there may set it',
    { [ROOT]: [{ extends: './gone.json' }, OLD] },
    [ROOT],
  ],
  [
    'where a package it extends as well may say otherwise',
    {
      [BASE]: [{ compilerOptions: OLD }],
      [ROOT]: [{ extends: [`./${BASE}`, '@old/tsconfig/base.json'] }, {
        ...OLD,
        ...BEHIND,
      }],
    },
    [BASE, ROOT],
  ],
  [
    'where the last it extends sets nothing',
    {
      'tsconfig.paths.json': [{}],
      [ROOT]: [{
        extends: './tsconfig.paths.json',
        compilerOptions: OLD,
      }],
    },
    [ROOT],
  ],
  [
    'nowhere it is said already',
    {
      [ROOT]: [{
        compilerOptions: {
          ...OLD,
          ...RAISED,
        },
      }],
      'tsconfig.app.json': [{ extends: '@new/tsconfig/base.json' }, {
        ...OLD,
        ...RAISED,
      }],
    },
    [],
  ],
  [
    'nowhere without a deprecated option',
    { [ROOT]: [{ compilerOptions: BEHIND }] },
    [],
  ],
])('asks for the setting %s', (_, given, expected) => {
  const paths = ignoringIn(given);

  expect(paths).toStrictEqual(expected);
});

it('adds the setting to those configs alone, over an older one', () => {
  const configs = new Map<string, Share>([
    [ROOT, {
      include: ['src'],
      compilerOptions: {
        ...BEHIND,
        ...OLD,
      },
    }],
    [BASE, { compilerOptions: OLD }],
  ]);
  const raised = withIgnoring(configs, [ROOT]);
  const written = Object.fromEntries(raised);

  expect(written).toStrictEqual({
    [ROOT]: {
      include: ['src'],
      compilerOptions: {
        ...RAISED,
        ...OLD,
      },
    },
    [BASE]: { compilerOptions: OLD },
  });
});

it('asks for the setting where the last of two it extends sets nothing', () => {
  const paths = ignoringIn({
    [BASE]: [{ compilerOptions: OLD }],
    'tsconfig.paths.json': [{}],
    [ROOT]: [{ extends: [`./${BASE}`, './tsconfig.paths.json'] }, OLD],
  });

  expect(paths).toStrictEqual([BASE, ROOT]);
});
