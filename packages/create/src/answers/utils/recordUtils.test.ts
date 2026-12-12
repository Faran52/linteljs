import { questionOf } from './readUtils';
import { unmetOf } from './recordUtils';

describe('unmetOf', () => {
  it('names the store rtk-query needs when another store is answered', () => {
    const data = questionOf('data');
    const unmet = unmetOf(data, 'rtk-query', { store: 'zustand' });
    const met = unmetOf(data, 'rtk-query', { store: 'redux-toolkit' });

    expect([unmet, met]).toEqual(['store', undefined]);
  });

  it('wants any answer but none for a `*` requirement', () => {
    const mocking = questionOf('mocking');
    const absent = unmetOf(mocking, 'msw', {});
    const none = unmetOf(mocking, 'msw', { data: 'none' });
    const given = unmetOf(mocking, 'msw', { data: 'fetch' });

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
    const empty = unmetOf(plugins, 'context7', { agents: [] });
    const listed = unmetOf(plugins, 'context7', { agents: ['none', 'codex'] });

    expect([empty, listed]).toEqual(['agents', undefined]);
  });

  it('requires nothing of a value without requires, one the question lacks, or a text', () => {
    const form = questionOf('form');
    const plain = unmetOf(form, 'tanstack-form', {});
    const unknown = unmetOf(form, 'formik', {});
    const text = unmetOf(questionOf('nodeVersion'), '26.1.0', {});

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
