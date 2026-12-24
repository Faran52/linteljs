import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Catalog, catalogReader } from '@choices/read/catalog/catalogReader';
import { manifestReader, type Question } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';
import { type Prompter } from '@terminal';

import { Cancelled } from '../../errors/cancelled/cancelledError';

import { questionsAsk } from './questionsAsk';

type SelectRequest = Parameters<Prompter['select']>[0];

type MultiSelectRequest = Parameters<Prompter['multiselect']>[0];

interface Asked {
  prompter: Prompter;
  selects: SelectRequest[];
  multiselects: MultiSelectRequest[];
}

const CANCEL = Symbol('cancel');

const QUESTIONS: Question[] = [
  {
    key: 'target',
    flag: 'target',
    prompt: 'Framework',
    kind: 'choice',
    scope: 'project',
    default: 'vite-react',
    values: {
      'vite-react': { label: 'React' },
      'vite-vue': {
        label: 'Vue',
        hint: 'progressive',
      },
    },
  },
  {
    key: 'testing',
    flag: 'testing',
    prompt: 'Testing',
    kind: 'choice',
    scope: 'project',
    default: 'jest',
    none: { label: 'No tests' },
    values: {
      vitest: { label: 'Vitest' },
      jest: {
        label: 'Jest',
        requires: { target: 'vite-react' },
      },
    },
  },
  {
    key: 'form',
    flag: 'form',
    prompt: 'Forms',
    kind: 'choice',
    scope: 'project',
    default: 'none',
    none: { label: 'No forms' },
    values: { formik: { label: 'Formik' } },
  },
  {
    key: 'languages',
    flag: 'languages',
    prompt: 'Languages',
    kind: 'multi',
    scope: 'workspace',
    default: ['en', 'fr'],
    values: {
      en: { label: 'English' },
      fr: { label: 'French' },
      de: { label: 'German' },
    },
  },
];

const CATALOG: Catalog = {
  values: {
    testing: [
      'vitest',
      'jest',
      'none',
    ],
  },
  languages: ['en', 'de'],
  defaults: {},
};

// Picks each select's initial value and each multiselect's initial values, or cancels at `cancelAt`.
const askedWith = (cancelAt?: string): Asked => {
  const selects: SelectRequest[] = [];
  const multiselects: MultiSelectRequest[] = [];
  const prompter: Prompter = {
    select: async (request) => {
      selects.push(request);

      return await Promise.resolve(request.message === cancelAt ? CANCEL : request.initialValue);
    },
    multiselect: async (request) => {
      multiselects.push(request);

      return await Promise.resolve(request.message === cancelAt ? CANCEL : request.initialValues);
    },
    text: async () => {
      return await Promise.resolve(CANCEL);
    },
    isCancel: (value): value is symbol => {
      return value === CANCEL;
    },
  };

  const asked: Asked = {
    prompter,
    selects,
    multiselects,
  };

  return asked;
};

describe('questionsAsk', () => {
  it('asks the offered questions in manifest order with their defaults', async () => {
    const {
      prompter,
      selects,
      multiselects,
    } = askedWith();

    const answered = await questionsAsk(prompter, QUESTIONS, CATALOG, {});

    expect(answered).toStrictEqual({
      target: 'vite-react',
      testing: 'jest',
      languages: ['en'],
    });

    expect(selects).toStrictEqual([
      {
        message: 'Framework',
        initialValue: 'vite-react',
        options: [
          {
            value: 'vite-react',
            label: 'React',
          },
          {
            value: 'vite-vue',
            label: 'Vue',
            hint: 'progressive',
          },
        ],
      },
      {
        message: 'Testing',
        initialValue: 'jest',
        options: [
          {
            value: 'vitest',
            label: 'Vitest',
          },
          {
            value: 'jest',
            label: 'Jest',
          },
          {
            value: 'none',
            label: 'No tests',
          },
        ],
      },
    ]);

    expect(multiselects).toStrictEqual([
      {
        message: 'Languages',
        initialValues: ['en'],
        required: false,
        options: [
          {
            value: 'en',
            label: 'English',
          },
          {
            value: 'de',
            label: 'German',
          },
        ],
      },
    ]);
  });

  it('keeps a given answer unasked and offers by it', async () => {
    const { prompter, selects } = askedWith();

    const answered = await questionsAsk(prompter, QUESTIONS, CATALOG, {
      target: 'vite-vue',
      languages: [],
    });
    const messages = selects
      .map((request) => {
        return request.message;
      });

    expect(answered).toStrictEqual({
      target: 'vite-vue',
      testing: 'vitest',
      languages: [],
    });

    expect(messages).toStrictEqual(['Testing']);
  });

  it('needs a pick of the surfaces an extension has, and of no other list', async () => {
    const { prompter, multiselects } = askedWith();
    const questions = await manifestReader();
    const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-crx');

    await questionsAsk(prompter, questions, catalog, { target: 'vite-crx' });

    const needed = multiselects
      .filter(({ required }) => {
        return required;
      })
      .map(({ message }) => {
        return message;
      });

    expect(needed).toStrictEqual(['Surfaces']);
  });

  it('starts from the shell defaults where the shell names one', async () => {
    const { prompter, multiselects } = askedWith();
    const catalog: Catalog = {
      ...CATALOG,
      defaults: {
        testing: 'vitest',
        languages: ['de'],
      },
    };

    const answered = await questionsAsk(prompter, QUESTIONS, catalog, {});
    const initialValues = multiselects
      .map((request) => {
        return request.initialValues;
      });

    expect(answered).toStrictEqual({
      target: 'vite-react',
      testing: 'vitest',
      languages: ['de'],
    });

    expect(initialValues).toStrictEqual([['de']]);
  });

  it.each(['Framework', 'Languages'])('throws Cancelled when %s is cancelled', async (message) => {
    const { prompter } = askedWith(message);

    const asking = questionsAsk(prompter, QUESTIONS, CATALOG, {});

    await expect(asking).rejects.toThrow(new Cancelled('Cancelled: nothing was written.'));
  });
});
