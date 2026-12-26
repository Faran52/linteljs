import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Answered } from '@choices/read/manifest/manifestReader';

import { forProjects } from './conditionUtils';
import { type RuleProject } from './ruleGroupUtils';

const projectOf = (dir: string, answers: Answered): RuleProject => {
  const project: RuleProject = {
    name: dir,
    dir,
    answers,
  };

  return project;
};

const WEB = projectOf('apps/web', { mocking: 'msw' });
const ADMIN = projectOf('apps/admin', { mocking: 'msw' });
const SITE = projectOf('apps/site', {});

const linesOf = (source: readonly string[], projects: readonly RuleProject[]): string[] => {
  const text = source.join('\n');

  return forProjects(text, projects).split('\n');
};

describe('forProjects', () => {
  it('keeps a marked line whose answer holds, without its marker', () => {
    const lines = linesOf([
      'a',
      'b <!-- when msw -->',
      'c',
    ], [WEB]);

    expect(lines).toStrictEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('drops a marked line whose answer does not', () => {
    const lines = linesOf([
      'a',
      'b <!-- when msw -->',
      'c',
    ], [SITE]);

    expect(lines).toStrictEqual(['a', 'c']);
  });

  it('leaves a marker that does not end its line as text', () => {
    const lines = linesOf(['a <!-- when msw --> b'], [SITE]);

    expect(lines).toStrictEqual(['a <!-- when msw --> b']);
  });

  it('drops the spaces that aligned a marker', () => {
    const lines = linesOf(['a   <!-- when msw -->'], [WEB]);

    expect(lines).toStrictEqual(['a']);
  });

  it('keeps a run unscoped when every project holds it', () => {
    const lines = linesOf(['- a <!-- when msw -->'], [WEB, ADMIN]);

    expect(lines).toStrictEqual(['- a']);
  });

  it('names once the projects that hold a run others do not', () => {
    const source = [
      '- a <!-- when msw -->',
      '  b <!-- when msw -->',
      'c',
      'd <!-- when msw -->',
    ];
    const lines = linesOf(source, [
      WEB,
      SITE,
      ADMIN,
    ]);

    expect(lines).toStrictEqual([
      '- `apps/web`, `apps/admin` only: a',
      '  b',
      'c',
      '`apps/web`, `apps/admin` only: d',
    ]);
  });

  it('names them at the end of a run in a fence', () => {
    const source = [
      '- list',
      '  ```text',
      '  a/ <!-- when msw -->',
      '  b/ <!-- when msw -->',
      '  ```',
      'c <!-- when msw -->',
    ];
    const lines = linesOf(source, [WEB, SITE]);

    expect(lines).toStrictEqual([
      '- list',
      '  ```text',
      '  a/',
      '  b/  (apps/web only)',
      '  ```',
      '`apps/web` only: c',
    ]);
  });

  it('holds neighbouring runs of two conditions apart', () => {
    const query = projectOf('apps/query', { data: 'tanstack-query' });
    const lines = linesOf(['a <!-- when msw -->', 'b <!-- when tanstack-query -->'], [WEB, query]);

    expect(lines).toStrictEqual(['`apps/web` only: a', '`apps/query` only: b']);
  });

  it.each<[string, Answered, boolean]>([
    [
      'store',
      { store: 'zustand' },
      true,
    ],
    [
      'store',
      { store: 'pinia' },
      true,
    ],
    [
      'store',
      { store: 'ngrx-signals' },
      true,
    ],
    [
      'no-store',
      { store: 'react-state' },
      true,
    ],
    [
      'no-store',
      { store: 'vue-reactivity' },
      true,
    ],
    [
      'store',
      { store: 'nuxt-state' },
      true,
    ],
    [
      'no-store',
      { store: 'nuxt-state' },
      false,
    ],
    [
      'no-store',
      { store: 'signals' },
      true,
    ],
    [
      'react-router',
      { router: 'react-router' },
      true,
    ],
    [
      'no-react-router-framework',
      { router: 'react-router' },
      true,
    ],
    [
      'no-react-router-framework',
      { router: 'tanstack-router' },
      true,
    ],
    [
      'store',
      { store: 'runes' },
      false,
    ],
    [
      'store',
      {
        target: 'astro',
        store: 'nanostores',
      },
      false,
    ],
    [
      'store',
      {
        target: 'expo',
        store: 'zustand',
      },
      false,
    ],
    [
      'store',
      {
        target: 'expo',
        store: 'tanstack-store',
      },
      false,
    ],
    [
      'store',
      {
        target: 'expo',
        store: 'redux-toolkit',
      },
      true,
    ],
    [
      'store',
      {
        target: 'next',
        store: 'tanstack-store',
      },
      true,
    ],
    [
      'no-store',
      { store: 'runes' },
      true,
    ],
    [
      'no-store',
      { store: 'pinia' },
      false,
    ],
    [
      'pinia',
      { store: 'pinia' },
      true,
    ],
    [
      'pinia',
      { store: 'zustand' },
      false,
    ],
    [
      'no-host',
      { hostedFramework: 'none' },
      true,
    ],
    [
      'no-host',
      { hostedFramework: 'vue' },
      false,
    ],
    [
      'popup',
      { surfaces: ['background', 'popup'] },
      true,
    ],
    [
      'popup',
      { surfaces: ['background'] },
      false,
    ],
    [
      'background',
      { surfaces: ['background'] },
      true,
    ],
    [
      'devtools-panel',
      { surfaces: ['devtools-panel'] },
      true,
    ],
    [
      'tailwind',
      { styling: 'tailwind' },
      true,
    ],
    [
      'tailwind',
      { styling: 'css-modules' },
      false,
    ],
    [
      'es-toolkit',
      { libraries: ['es-toolkit'] },
      true,
    ],
    [
      'tanstack-query',
      { data: 'tanstack-query' },
      true,
    ],
    [
      'rtk-query',
      { data: 'rtk-query' },
      true,
    ],
    [
      'tanstack-router',
      { router: 'tanstack-router' },
      true,
    ],
    [
      'react-router',
      { router: 'react-router-framework' },
      true,
    ],
    [
      'react-router',
      { router: 'tanstack-router' },
      false,
    ],
    [
      'react-router-framework',
      { router: 'react-router-framework' },
      true,
    ],
    [
      'react-router-framework',
      { router: 'react-router' },
      false,
    ],
    [
      'no-react-router-framework',
      { router: 'single-page' },
      true,
    ],
    [
      'no-react-router-framework',
      { router: 'react-router-framework' },
      false,
    ],
  ])('reads %s from %o as %s', (condition, answers, held) => {
    const lines = linesOf(['a', `b <!-- when ${condition} -->`], [projectOf('apps/web', answers)]);

    const expected = held ? ['a', 'b'] : ['a'];

    expect(lines).toStrictEqual(expected);
  });

  it('refuses a condition it does not know', () => {
    expect(() => {
      return linesOf(['a <!-- when moon -->'], [WEB]);
    }).toThrow(new Error('Unknown rule condition: moon'));
  });
});
