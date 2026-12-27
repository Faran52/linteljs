import { expect, it } from 'vitest';

import { TEMPLATES_ROOT } from '@disk';

import { Refused } from '../../errors/refused/refusedError';
import { type Catalog, catalogReader } from '../../read/catalog/catalogReader';
import {
  type Answered,
  manifestReader,
  type Question,
} from '../../read/manifest/manifestReader';

import { answersCheck } from './answersCheck';

const catalogOf = (): Catalog => {
  const catalog: Catalog = {
    values: {
      testing: ['vitest'],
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

const checkedFor = async (given: Answered): Promise<Answered> => {
  const questions = await manifestReader();
  const catalog = catalogOf();

  return answersCheck(questions, catalog, given);
};

it('fills each asked question with its offered default and skips the unasked', async () => {
  const actual = await checkedFor({ target: 'vite-react' });

  expect(actual).toEqual({
    target: 'vite-react',
    layout: 'monorepo',
    testing: 'vitest',
    styling: 'css',
    form: 'react-actions',
    store: 'react-state',
    data: 'fetch',
    mocking: 'local',
    languages: [],
    agents: ['claude-code'],
    plugins: [
      'ponytail',
      'context7',
      'frontend-design',
    ],
    typeSafety: 'strict',
  });
});

it('takes the shell default over the question default where the shell names one', async () => {
  const questions = await manifestReader();
  const { values, ...offered } = catalogOf();
  const catalog: Catalog = {
    ...offered,
    values: {
      ...values,
      testing: ['vitest', 'jest'],
    },
    defaults: {
      testing: 'jest',
      styling: 'tailwind',
    },
  };
  const actual = answersCheck(questions, catalog, { target: 'vite-react' });

  expect(actual).toMatchObject({
    testing: 'jest',
    styling: 'tailwind',
    form: 'react-actions',
  });
});

it('takes the first offer for a choice whose default is not offered', async () => {
  const questions = await manifestReader();
  const catalog = catalogOf();
  const typeSafeties = questions
    .filter((question) => {
      return question.key === 'typeSafety';
    })
    .map((question) => {
      const moved: Question = {
        ...question,
        default: 'gone',
      };

      return moved;
    });
  const actual = answersCheck(typeSafeties, catalog, {});

  expect(actual).toEqual({ typeSafety: 'strict' });
});

it('keeps what is given and offered', async () => {
  const actual = await checkedFor({
    store: 'redux-toolkit',
    data: 'rtk-query',
    mocking: 'msw',
    agents: [],
  });

  expect(actual).toMatchObject({
    store: 'redux-toolkit',
    data: 'rtk-query',
    mocking: 'msw',
    agents: [],
  });
});

it('records plugins as an empty list when no agent is picked', async () => {
  const actual = await checkedFor({ agents: [] });

  expect(actual).toHaveProperty('plugins', []);
});

it.each([
  [{}, ['chrome']],
  [{ browser: 'firefox', browsers: ['chrome'] }, ['firefox', 'chrome']],
])('records vite-crx browsers as the full list, the answered browser first, from %o', async (given, expected) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-crx');
  const actual = answersCheck(questions, catalog, {
    target: 'vite-crx',
    ...given,
  });

  expect(actual).toHaveProperty('browsers', expected);
});

it.each<[Answered, string[]]>([
  [{}, ['popup', 'background']],
  [{ surfaces: [] }, []],
  [{ surfaces: ['devtools-panel'] }, ['devtools-panel']],
])('records both vite-crx starter surfaces only where none are answered, from %o', async (given, expected) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-crx');
  const actual = answersCheck(questions, catalog, {
    target: 'vite-crx',
    ...given,
  });

  expect(actual).toHaveProperty('surfaces', expected);
});

it('asks no typescript library for languages, and refuses the flag', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'typescript');
  const actual = answersCheck(questions, catalog, { target: 'typescript' });

  expect(actual).not.toHaveProperty('languages');

  expect(() => {
    answersCheck(questions, catalog, {
      target: 'typescript',
      languages: ['ar'],
    });
  }).toThrow('--languages is not asked here');
});

it('asks an extension for languages only beside a popup, and refuses the flag without one', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-crx');
  const popup = answersCheck(questions, catalog, {
    target: 'vite-crx',
    languages: ['ar'],
  });
  const background = answersCheck(questions, catalog, {
    target: 'vite-crx',
    surfaces: ['background'],
  });

  expect(popup.languages).toEqual(['ar']);
  expect(background).not.toHaveProperty('languages');

  expect(() => {
    answersCheck(questions, catalog, {
      target: 'vite-crx',
      surfaces: ['background', 'devtools-panel'],
      languages: ['ar'],
    });
  }).toThrow('--languages is not asked here');
});

it('records browsers alone where no browser is asked', async () => {
  const questions = await manifestReader();
  const browsers = questions
    .filter((question) => {
      return question.key === 'browsers';
    });
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-crx');
  const actual = answersCheck(browsers, catalog, { browsers: ['firefox'] });

  expect(actual).toStrictEqual({ browsers: ['firefox'] });
});

it.each(['vite-vue', 'nuxt'])('accepts v-model form and local mocking on the %s target', async (target) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const actual = answersCheck(questions, catalog, {
    target,
    form: 'v-model',
    mocking: 'local',
  });

  expect(actual).toMatchObject({
    form: 'v-model',
    mocking: 'local',
  });
});

it.each<[string, Answered, RegExp]>([
  [
    'a value whose requirement is unmet',
    { data: 'rtk-query' },
    /--data rtk-query needs a store answer/u,
  ],
  [
    'a value the shell lacks',
    { testing: 'jest' },
    /--testing jest is not offered here; pick from: vitest$/u,
  ],
  [
    'a value beside several the shell has',
    { styling: 'stylex' },
    /--styling stylex is not offered here; pick from: tailwind, css$/u,
  ],
  [
    'a list for a question that went unasked',
    {
      agents: [],
      plugins: ['ponytail'],
    },
    /--plugins is not asked here/u,
  ],
  [
    'an unasked question',
    { e2e: 'playwright' },
    /--e2e is not asked here/u,
  ],
  [
    'a list for a choice',
    { form: ['none'] },
    /--form takes one value/u,
  ],
  [
    'one value for a multi',
    { languages: 'en' },
    /--languages takes a list/u,
  ],
])('refuses %s', async (_name, given, message) => {
  const checking = checkedFor(given);

  await expect(checking).rejects.toThrow(Refused);
  await expect(checking).rejects.toThrow(message);
});

it('takes the empty list a record keeps for a question that went unasked', async () => {
  const answered = await checkedFor({
    agents: [],
    plugins: [],
  });

  expect(answered.plugins).toStrictEqual([]);
});

it('refuses testing none, and takes none where the shell\'s catalog offers it', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');

  const checking = (): Answered => {
    return answersCheck(questions, catalog, {
      target: 'vite-react',
      testing: 'none',
    });
  };

  const react = answersCheck(questions, catalog, {
    target: 'vite-react',
    e2e: 'none',
  });

  expect(checking).toThrow('--testing none is not offered here; pick from: vitest');
  expect(react.e2e).toBe('none');
});

it('takes react-hook-form on astro with the react host only', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'astro');
  const { form } = answersCheck(questions, catalog, {
    target: 'astro',
    hostedFramework: 'react',
    form: 'react-hook-form',
  });

  expect(form).toBe('react-hook-form');

  expect(() => {
    return answersCheck(questions, catalog, {
      target: 'astro',
      hostedFramework: 'vue',
      form: 'react-hook-form',
    });
  }).toThrow('--form react-hook-form needs a hostedFramework answer that allows it');
});

it.each([
  'next',
  'vite-react',
  'expo',
])('takes react-hook-form on %s, which asks no hosted framework', async (target) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const { form } = answersCheck(questions, catalog, {
    target,
    form: 'react-hook-form',
  });

  expect(form).toBe('react-hook-form');
});

it('takes tanstack-form on astro with a hosted framework only', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'astro');
  const { form } = answersCheck(questions, catalog, {
    target: 'astro',
    hostedFramework: 'svelte',
    form: 'tanstack-form',
  });

  expect(form).toBe('tanstack-form');

  expect(() => {
    return answersCheck(questions, catalog, {
      target: 'astro',
      hostedFramework: 'none',
      form: 'tanstack-form',
    });
  }).toThrow('--form tanstack-form needs a hostedFramework answer that allows it');
});

it.each([
  'next',
  'sveltekit',
])('takes tanstack-form on %s, which asks no hosted framework', async (target) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const { form } = answersCheck(questions, catalog, {
    target,
    form: 'tanstack-form',
  });

  expect(form).toBe('tanstack-form');
});
