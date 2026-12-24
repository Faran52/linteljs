import { questionOf } from './readUtils';
import { unmetOf } from './recordUtils';

import type { AnswerKey } from '@config/vocabulary';

const asksAll = (): boolean => {
  return true;
};

describe('unmetOf', () => {
  it('names the store rtk-query needs when another store is answered', () => {
    const data = questionOf('data');
    const unmet = unmetOf(data, 'rtk-query', { store: 'zustand' }, asksAll);
    const met = unmetOf(data, 'rtk-query', { store: 'redux-toolkit' }, asksAll);

    expect([unmet, met]).toEqual(['store', undefined]);
  });

  it('wants any answer but none for a `*` requirement', () => {
    const mocking = questionOf('mocking');
    const absent = unmetOf(mocking, 'msw', {}, asksAll);
    const none = unmetOf(mocking, 'msw', { data: 'none' }, asksAll);
    const given = unmetOf(mocking, 'msw', { data: 'fetch' }, asksAll);

    expect([
      absent,
      none,
      given,
    ]).toEqual([
      'data',
      'data',
      undefined,
    ]);
  });

  it('reads a listed answer value by value', () => {
    const plugins = questionOf('plugins');
    const empty = unmetOf(plugins, 'context7', { agents: [] }, asksAll);
    const listed = unmetOf(plugins, 'context7', { agents: ['none', 'codex'] }, asksAll);

    expect([empty, listed]).toEqual(['agents', undefined]);
  });

  it('wants the react host for react-hook-form, and counts a host the shell does not ask as met', () => {
    const form = questionOf('form');

    const asksNoHost = (key: AnswerKey): boolean => {
      return key !== 'hostedFramework';
    };

    const vue = unmetOf(form, 'react-hook-form', { hostedFramework: 'vue' }, asksAll);
    const react = unmetOf(form, 'react-hook-form', { hostedFramework: 'react' }, asksAll);
    const unasked = unmetOf(form, 'react-hook-form', {}, asksNoHost);

    expect([
      vue,
      react,
      unasked,
    ]).toEqual([
      'hostedFramework',
      undefined,
      undefined,
    ]);
  });

  it('wants any host for tanstack-form, and counts a host the shell does not ask as met', () => {
    const form = questionOf('form');

    const asksNoHost = (key: AnswerKey): boolean => {
      return key !== 'hostedFramework';
    };

    const none = unmetOf(form, 'tanstack-form', { hostedFramework: 'none' }, asksAll);
    const svelte = unmetOf(form, 'tanstack-form', { hostedFramework: 'svelte' }, asksAll);
    const unasked = unmetOf(form, 'tanstack-form', {}, asksNoHost);

    expect([
      none,
      svelte,
      unasked,
    ]).toEqual([
      'hostedFramework',
      undefined,
      undefined,
    ]);
  });

  it('wants one of a listed requirement', () => {
    const stories = questionOf('stories');
    const svelte = unmetOf(stories, 'storybook', { hostedFramework: 'svelte' }, asksAll);
    const solid = unmetOf(stories, 'storybook', { hostedFramework: 'solid' }, asksAll);
    const none = unmetOf(stories, 'storybook', { hostedFramework: 'none' }, asksAll);

    expect([
      svelte,
      solid,
      none,
    ]).toEqual([
      undefined,
      'hostedFramework',
      'hostedFramework',
    ]);
  });

  it('rules a value out beside an answer it excludes', () => {
    const form = questionOf('form');
    const store = questionOf('store');
    const solidTarget = unmetOf(form, 'tanstack-form', { target: 'vite-solid', hostedFramework: 'vue' }, asksAll);
    const solidHost = unmetOf(form, 'tanstack-form', { hostedFramework: 'solid' }, asksAll);
    const atoms = unmetOf(store, 'nanostores', { hostedFramework: 'solid' }, asksAll);
    const plain = unmetOf(store, 'nanostores', { hostedFramework: 'none' }, asksAll);
    const vueTarget = unmetOf(store, 'tanstack-store', { target: 'vite-vue' }, asksAll);

    expect([
      solidTarget,
      solidHost,
      atoms,
      plain,
      vueTarget,
    ]).toEqual([
      'target',
      'hostedFramework',
      'hostedFramework',
      undefined,
      undefined,
    ]);
  });

  it('names the first unmet answer in ask order, whichever the value lists first', () => {
    const question = {
      values: {
        demo: {
          label: 'Demo',
          requires: { data: 'fetch', store: 'zustand' },
          excludes: { target: 'next' },
        },
      },
    };
    const excluded = unmetOf(question, 'demo', { target: 'next' }, asksAll);
    const required = unmetOf(question, 'demo', { target: 'nuxt' }, asksAll);

    expect([excluded, required]).toEqual(['target', 'store']);
  });

  it('requires nothing of a value without requires, one the question lacks, or a text', () => {
    const form = questionOf('form');
    const plain = unmetOf(form, 'react-actions', {}, asksAll);
    const unknown = unmetOf(form, 'formik', {}, asksAll);
    const text = unmetOf(questionOf('nodeVersion'), '26.1.0', {}, asksAll);

    expect([
      plain,
      unknown,
      text,
    ]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });
});
