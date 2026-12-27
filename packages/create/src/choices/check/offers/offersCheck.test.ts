import {
  describe,
  expect,
  it,
} from 'vitest';

import { type AnswerKey } from '@answers';

import { type Catalog } from '../../read/catalog/catalogReader';
import {
  type Answered,
  manifestReader,
  type Question,
} from '../../read/manifest/manifestReader';

import { offersCheck, unmetIn } from './offersCheck';

const questionOf = async (key: AnswerKey): Promise<Question> => {
  const questions = await manifestReader();
  const [question] = questions
    .filter((candidate) => {
      return candidate.key === key;
    });

  if (question === undefined) {
    throw new Error(`no question ${key}`);
  }

  return question;
};

const catalogOf = (): Catalog => {
  const catalog: Catalog = {
    values: {
      testing: ['vitest', 'jest'],
      form: ['react-hook-form', 'react-actions'],
      data: [
        'rtk-query',
        'tanstack-query',
        'fetch',
      ],
      mocking: ['msw', 'local'],
      store: ['redux-toolkit', 'react-state'],
      styling: ['tailwind', 'css'],
    },
    languages: ['en'],
    defaults: {},
  };

  return catalog;
};

const offersOf = async (key: AnswerKey, answered: Answered = {}): Promise<string[]> => {
  const question = await questionOf(key);
  const catalog = catalogOf();

  return offersCheck(catalog, question, answered);
};

describe('offersCheck', () => {
  it.each<[AnswerKey, Answered, string[]]>([
    [
      'testing',
      {},
      ['vitest', 'jest'],
    ],
    [
      'form',
      {},
      ['react-hook-form', 'react-actions'],
    ],
    [
      'e2e',
      {},
      [],
    ],
    [
      'data',
      {},
      ['tanstack-query', 'fetch'],
    ],
    [
      'data',
      { store: 'redux-toolkit' },
      [
        'tanstack-query',
        'rtk-query',
        'fetch',
      ],
    ],
    [
      'mocking',
      {},
      ['local'],
    ],
    [
      'mocking',
      { data: 'none' },
      ['local'],
    ],
    [
      'mocking',
      { data: 'tanstack-query' },
      ['msw', 'local'],
    ],
    [
      'languages',
      {},
      ['en'],
    ],
    [
      'agents',
      {},
      [
        'claude-code',
        'codex',
        'copilot',
        'cursor',
        'gemini-cli',
        'antigravity',
      ],
    ],
    [
      'typeSafety',
      {},
      ['strict', 'relaxed'],
    ],
    [
      'plugins',
      { agents: [] },
      [],
    ],
    [
      'plugins',
      { agents: ['claude-code'] },
      [
        'ponytail',
        'context7',
        'frontend-design',
      ],
    ],
  ])('offers %s after %j as %j', async (key, answered, expected) => {
    const actual = await offersOf(key, answered);

    expect(actual).toEqual(expected);
  });

  it('leaves a question unasked when none is all the shell offers, and keeps none beside a value', async () => {
    const question = await questionOf('e2e');
    const catalog = catalogOf();
    const bare: Catalog = {
      ...catalog,
      values: { e2e: ['none'] },
    };
    const full: Catalog = {
      ...catalog,
      values: { e2e: ['none', 'playwright'] },
    };
    const unasked = offersCheck(bare, question, {});
    const asked = offersCheck(full, question, {});

    expect(unasked).toEqual([]);
    expect(asked).toEqual(['playwright', 'none']);
  });
});

describe('unmetIn', () => {
  it('names the answer a value needs and is not given', async () => {
    const data = await questionOf('data');
    const catalog = catalogOf();
    const unmet = unmetIn(catalog, data, 'rtk-query', { store: 'zustand' });
    const met = unmetIn(catalog, data, 'rtk-query', { store: 'redux-toolkit' });
    const free = unmetIn(catalog, data, 'tanstack-query', {});

    expect([
      unmet,
      met,
      free,
    ]).toEqual([
      'store',
      undefined,
      undefined,
    ]);
  });

  it('counts a requirement on a question the shell does not ask as met', async () => {
    const form = await questionOf('form');
    const unhosted = catalogOf();
    const hosted: Catalog = {
      ...unhosted,
      values: {
        ...unhosted.values,
        hostedFramework: ['react', 'vue'],
      },
    };
    const unasked = unmetIn(unhosted, form, 'react-hook-form', {});
    const asked = unmetIn(hosted, form, 'react-hook-form', { hostedFramework: 'vue' });

    expect([unasked, asked]).toEqual([undefined, 'hostedFramework']);
  });
});
