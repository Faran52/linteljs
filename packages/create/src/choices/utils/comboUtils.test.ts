import {
  describe,
  expect,
  it,
} from 'vitest';

import { type AnswerKey } from '@answers';
import { TEMPLATES_ROOT } from '@disk';

import { answersCheck } from '../check/answers/answersCheck';
import { type Catalog, catalogReader } from '../read/catalog/catalogReader';
import { manifestReader, type Question } from '../read/manifest/manifestReader';

import {
  answeredAxesOf,
  combosOf,
  pinnedPassOf,
} from './comboUtils';

const questionsOf = async (keys: AnswerKey[]): Promise<Question[]> => {
  const questions = await manifestReader();
  const kept = questions
    .filter((question) => {
      return keys.includes(question.key);
    });

  return kept;
};

const catalogOf = (values: Catalog['values']): Catalog => {
  const catalog: Catalog = {
    values,
    languages: ['en', 'ar'],
    defaults: {},
  };

  return catalog;
};

describe('combosOf', () => {
  it('offers a value only where an earlier answer meets what it requires', async () => {
    const questions = await questionsOf([
      'target',
      'hostedFramework',
      'store',
      'data',
    ]);
    const catalog = catalogOf({
      store: ['redux-toolkit', 'react-state'],
      data: ['rtk-query', 'fetch'],
    });
    const actual = combosOf(questions, catalog, 'vite-react');

    expect(actual).toEqual([
      {
        target: 'vite-react',
        store: 'redux-toolkit',
        data: 'rtk-query',
      },
      {
        target: 'vite-react',
        store: 'redux-toolkit',
        data: 'fetch',
      },
      {
        target: 'vite-react',
        store: 'react-state',
        data: 'fetch',
      },
    ]);
  });

  it('takes every subset of a multi question offers', async () => {
    const questions = await questionsOf(['target', 'libraries']);
    const catalog = catalogOf({ libraries: ['zod', 'es-toolkit'] });
    const actual = combosOf(questions, catalog, 'vite-react');

    expect(actual).toEqual([
      {
        target: 'vite-react',
        libraries: [],
      },
      {
        target: 'vite-react',
        libraries: ['es-toolkit'],
      },
      {
        target: 'vite-react',
        libraries: ['zod'],
      },
      {
        target: 'vite-react',
        libraries: ['zod', 'es-toolkit'],
      },
    ]);
  });

  it('holds the pinned keys at their defaults', async () => {
    const questions = await questionsOf([
      'target',
      'languages',
      'agents',
      'plugins',
    ]);
    const catalog = catalogOf({});
    const actual = combosOf(questions, catalog, 'vite-react');

    expect(actual).toEqual([
      {
        target: 'vite-react',
        languages: [],
        agents: ['claude-code'],
        plugins: [
          'ponytail',
          'context7',
          'frontend-design',
        ],
      },
    ]);
  });

  it.each(['vite-vue', 'nuxt'])('gives only combos answersCheck keeps unchanged on the %s target', async (target) => {
    const questions = await manifestReader();
    const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
    const combos = combosOf(questions, catalog, target);
    const checked = combos
      .map((combo) => {
        return answersCheck(questions, catalog, combo);
      });

    expect(combos.length).toBeGreaterThan(1);
    expect(checked).toEqual(combos);
  });
});

describe('pinnedPassOf', () => {
  it('tries each other offered value of a pinned key alone on the defaults', async () => {
    const questions = await questionsOf([
      'target',
      'store',
      'languages',
      'agents',
      'plugins',
    ]);
    const catalog: Catalog = {
      ...catalogOf({ store: ['react-state'] }),
      languages: ['en'],
    };
    const actual = pinnedPassOf(questions, catalog, 'vite-react');
    const base = {
      target: 'vite-react',
      store: 'react-state',
      languages: [],
      agents: ['claude-code'],
      plugins: [
        'ponytail',
        'context7',
        'frontend-design',
      ],
    };
    const agents = [
      'codex',
      'copilot',
      'cursor',
      'gemini-cli',
      'antigravity',
    ]
      .map((agent) => {
        const combo = {
          ...base,
          agents: [agent],
        };

        return combo;
      });
    const plugins = [
      'ponytail',
      'context7',
      'frontend-design',
    ]
      .map((plugin) => {
        const combo = {
          ...base,
          plugins: [plugin],
        };

        return combo;
      });

    expect(actual).toEqual([
      {
        ...base,
        languages: ['en'],
      },
      ...agents,
      ...plugins,
    ]);
  });
});

it('tries a pinned value only on a target that offers it', async () => {
  const asked = await questionsOf(['target', 'languages']);
  const questions = asked
    .map((question) => {
      const ar = {
        label: 'Arabic',
        requires: { target: 'next' },
      };
      const limited: Question = {
        ...question,
        values: question.key === 'languages' ? { ar } : question.values,
      };

      return limited;
    });
  const catalog = catalogOf({});
  const next = pinnedPassOf(questions, catalog, 'next');
  const react = pinnedPassOf(questions, catalog, 'vite-react');

  expect(next).toEqual([
    {
      target: 'next',
      languages: ['ar'],
    },
  ]);

  expect(react).toEqual([]);
});

describe('answeredAxesOf', () => {
  it('gives no axis to a question the answers leave out', async () => {
    const questions = await questionsOf(['target', 'libraries']);
    const catalog = catalogOf({ libraries: ['zod'] });
    const actual = answeredAxesOf(questions, catalog, { target: 'vite-react' });

    expect(actual).toEqual({ target: 'vite-react' });
  });

  it('gives a choice its value and each offered multi value a presence axis', async () => {
    const questions = await questionsOf([
      'target',
      'hostedFramework',
      'store',
      'libraries',
    ]);
    const catalog = catalogOf({
      store: ['react-state'],
      libraries: ['zod', 'es-toolkit'],
    });
    const actual = answeredAxesOf(questions, catalog, {
      target: 'vite-react',
      store: 'react-state',
      libraries: ['zod'],
    });

    expect(actual).toEqual({
      'target': 'vite-react',
      'store': 'react-state',
      'libraries:zod': 'yes',
      'libraries:es-toolkit': 'no',
    });
  });
});
