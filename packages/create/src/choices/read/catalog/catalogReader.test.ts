import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { Ajv2020 } from 'ajv/dist/2020';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { QUESTIONS } from '@config/vocabulary';

import { schemaFor } from '@answers/utils/schemaUtils';
import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve';
import { type Plan } from '@resolve/types';

import { configRecord } from '../../record/config/configRecord';
import { shellOffersOf } from '../../utils/shellUtils';
import { manifestReader, type Question } from '../manifest/manifestReader';

import {
  type Catalog,
  catalogReader,
  requiredByTargetOf,
} from './catalogReader';

const packageRoot = join(import.meta.dirname, '../../../..');
const workspaceRoot = join(packageRoot, '../..');
const SCHEMA_FILE = 'linteljs.config.v2.schema.json';

const defaultPlanOf = (shell: string, questions: readonly Question[], catalog: Catalog): Plan => {
  const plan = planResolve({
    directory: '/work/app',
    projects: [{ answered: { target: shell } }],
    host: {
      packageManager: 'pnpm',
      packageManagerVersion: '12.9.0',
      nodeVersion: '26.0.0',
    },
    install: true,
  }, questions, () => {
    return catalog;
  });

  return plan;
};

// A path ending in `/` is a folder, any other a file with that text.
const TREE: Record<string, string> = {
  'common/': '',
  'shared/i18n/locales/en/': '',
  'shared/languages/ja/': '',
  'shells/demo/share.json': `{
    "defaults": { "testing": "vitest", "libraries": ["zod"] },
    "place": { "i18n": "src/i18n" }
  }`,
  'shells/demo/base/src/': '',
  'shells/demo/testing/vitest/': '',
  'shells/demo/mocking/msw/testing/vitest/': '',
  'shells/demo/styling/share.json': '{ "groups": { "atomic": ["stylex", "tailwind"] } }',
  'shells/demo/styling/atomic/': '',
  'shells/overlap/styling/share.json': '{ "groups": { "one": ["stylex", "tailwind"], "two": ["tailwind", "css"] } }',
  'shells/overlap/styling/one/': '',
  'shells/overlap/styling/two/': '',
  'shells/demo/libraries/es-toolkit/': '',
  'shells/demo/libraries/zod-off/': '',
  'shells/bare/base/': '',
  'shells/no-value/testing/mocha/': '',
  'shells/no-none/testing/none/': '',
  'shells/no-group-value/styling/share.json': '{ "groups": { "sheets": ["plain", "tailwind", "fancy"] } }',
  'shells/no-group-value/styling/sheets/': '',
  'shells/no-off-value/libraries/lodash-off/': '',
  'shells/not-object/testing/share.json': '[]',
  'shells/not-object/testing/vitest/': '',
  'shells/bad-default/share.json': '{ "defaults": { "libraries": [1] } }',
};

const FIXTURE_SHELLS = [
  'demo',
  'overlap',
  'bare',
  'no-value',
  'no-none',
  'no-group-value',
  'no-off-value',
  'not-object',
  'bad-default',
];

// The manifest with one target per fixture shell, named after it.
const fixtureQuestions = async (): Promise<Question[]> => {
  const questions = await manifestReader();
  const entries = FIXTURE_SHELLS
    .map((shell) => {
      const entry: [string, Question['values'][string]] = [shell, { label: shell }];

      return entry;
    });

  return questions
    .map((question) => {
      const values = question.key === 'target' ? Object.fromEntries(entries) : question.values;
      const mapped: Question = {
        ...question,
        values,
      };

      return mapped;
    });
};

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'catalog-reader-');

  root = await mkdtemp(prefix);

  for (const [path, text] of Object.entries(TREE)) {
    const full = join(root, path);

    if (path.endsWith('/')) {
      await mkdir(full, { recursive: true });
    }
    else {
      await mkdir(dirname(full), { recursive: true });
      await writeFile(full, text);
    }
  }
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('offers what each question folder covers at its top level, with the languages and shell defaults', async () => {
  const questions = await fixtureQuestions();
  const catalog = await catalogReader(questions, root, 'demo');

  expect(catalog).toEqual({
    values: {
      testing: ['vitest'],
      libraries: ['es-toolkit'],
      styling: ['stylex', 'tailwind'],
      mocking: ['msw'],
    },
    languages: ['en', 'ja'],
    defaults: {
      testing: 'vitest',
      libraries: ['zod'],
    },
  });
});

it('offers a value that overlapping groups both serve once, in first-seen order', async () => {
  const questions = await fixtureQuestions();
  const catalog = await catalogReader(questions, root, 'overlap');
  const expected = [
    'stylex',
    'tailwind',
    'css',
  ];

  expect(catalog.values.styling).toEqual(expected);
});

it('lays the shell defaults over the common ones, key by key', async () => {
  const questions = await fixtureQuestions();
  const common = '{ "defaults": { "typeSafety": "strict", "testing": "jest" } }';

  await writeFile(join(root, 'common', 'share.json'), common);

  const catalog = await catalogReader(questions, root, 'demo');

  expect(catalog.defaults).toEqual({
    typeSafety: 'strict',
    testing: 'vitest',
    libraries: ['zod'],
  });
});

it('reads a shell with no question folder and no share.json as offering nothing', async () => {
  const questions = await fixtureQuestions();
  const catalog = await catalogReader(questions, root, 'bare');

  expect([catalog.values, catalog.defaults]).toEqual([{}, {}]);
});

it.each([
  ['no-value', 'shells/no-value/testing/mocha names no value of testing: mocha'],
  ['no-none', 'shells/no-none/testing/none names no value of testing: none'],
  ['no-group-value', 'shells/no-group-value/styling/sheets names no value of styling: plain, fancy'],
  ['no-off-value', 'shells/no-off-value/libraries/lodash-off names no value of libraries: lodash'],
  ['not-object', 'shells/not-object/testing/share.json is not an object'],
  ['bad-default', 'share key libraries must be a list of strings'],
])('refuses the %s shell', async (shell, message) => {
  const questions = await fixtureQuestions();

  const reading = catalogReader(questions, root, shell);

  await expect(reading).rejects.toThrow(message);
});

it('offers no language where the shell places no i18n files', async () => {
  const questions = await fixtureQuestions();
  const catalog = await catalogReader(questions, root, 'bare');

  expect(catalog).not.toHaveProperty('languages');
});

it('refuses an unknown target', async () => {
  const questions = await manifestReader();
  const reading = catalogReader(questions, root, 'gone');

  await expect(reading).rejects.toThrow('target gone has no folder under templates/shells/');
});

it('refuses a manifest with no target question', async () => {
  const reading = catalogReader([], root, 'vite-react');

  await expect(reading).rejects.toThrow('target vite-react has no folder under templates/shells/');
});

it('reads the shell of every real target', async () => {
  const questions = await manifestReader();
  const targets = questions
    .filter((question) => {
      return question.key === 'target';
    })
    .flatMap((question) => {
      return Object.keys(question.values);
    });
  const reads = targets
    .map(async (target) => {
      return await catalogReader(questions, TEMPLATES_ROOT, target);
    });
  const catalogs = await Promise.all(reads);
  const asked = catalogs
    .filter((catalog) => {
      return Object.keys(catalog.values).length > 0;
    });

  expect(asked).toHaveLength(11);
});

describe('the vite-react target', () => {
  let offered: Partial<Record<string, string[]>> = {};

  beforeEach(async () => {
    const questions = await manifestReader();
    const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');
    const entries = Object.entries(catalog.values)
      .map(([key, values]) => {
        const sorted = values
          .toSorted((left, right) => {
            return left.localeCompare(right);
          });
        const entry: [string, string[]] = [key, sorted];

        return entry;
      });

    offered = Object.fromEntries(entries);
  });

  it.each([
    ['data', [
      'fetch',
      'rtk-query',
      'tanstack-query',
    ]],
    ['e2e', ['none', 'playwright']],
    ['form', [
      'react-actions',
      'react-hook-form',
      'tanstack-form',
    ]],
    ['libraries', [
      'es-toolkit',
      't3-env',
      'ts-pattern',
      'zod',
    ]],
    ['mocking', ['local', 'msw']],
    ['router', [
      'react-router',
      'react-router-framework',
      'single-page',
      'tanstack-router',
    ]],
    ['store', [
      'react-state',
      'redux-toolkit',
      'tanstack-store',
      'zustand',
    ]],
    ['stories', ['none', 'storybook']],
    ['styling', [
      'css',
      'stylex',
      'tailwind',
    ]],
    ['testing', ['vitest']],
  ])('offers %s', (key, values) => {
    const keys = Object.keys(offered);

    expect(keys).toHaveLength(10);

    expect(offered[key]).toEqual(values);
  });
});

it.each([
  'vite-vue',
  'nuxt',
  'astro',
])('offers libraries, e2e and stories on the %s target', async (target) => {
  const questions = await manifestReader();
  const { values } = await catalogReader(questions, TEMPLATES_ROOT, target);
  const libraries = values.libraries
    ?.toSorted((left, right) => {
      return left.localeCompare(right);
    });

  expect(libraries).toEqual([
    'es-toolkit',
    't3-env',
    'ts-pattern',
    'zod',
  ]);

  expect(values.e2e).toEqual(['none', 'playwright']);
  expect(values.stories).toEqual(['none', 'storybook']);
});

it('maps every target to the keys its shell requires', async () => {
  const questions = await manifestReader();
  const requiredByTarget = await requiredByTargetOf(questions, TEMPLATES_ROOT);
  const reads = Object.keys(requiredByTarget)
    .map(async (shell) => {
      const catalog = await catalogReader(questions, TEMPLATES_ROOT, shell);
      const entry: [string, readonly string[]] = [shell, shellOffersOf(questions, catalog).required];

      return entry;
    });
  const entries = await Promise.all(reads);
  const expected = Object.fromEntries(entries);
  const targets = questions
    .filter((question) => {
      return question.key === 'target';
    })
    .flatMap((question) => {
      return Object.keys(question.values);
    });

  const mapped = Object.keys(requiredByTarget);

  expect(mapped).toEqual(targets);
  expect(requiredByTarget).toEqual(expected);
});

it('generates the v2 schema both checked-in copies hold', async () => {
  const questions = await manifestReader();
  const requiredByTarget = await requiredByTargetOf(questions, TEMPLATES_ROOT);
  const generated = schemaFor(QUESTIONS, requiredByTarget);
  const canonical = await readFile(join(workspaceRoot, 'schemas', SCHEMA_FILE), 'utf8');
  const packaged = await readFile(join(packageRoot, 'templates/schemas', SCHEMA_FILE), 'utf8');

  expect(canonical).toBe(generated);
  expect(packaged).toBe(generated);
});

it.each([
  ['vite-react', 'testing'],
  ['vite-crx', 'browsers'],
])('validates the default %s record against the schema, and refuses it without %s', async (shell, offered) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, shell);
  const requiredByTarget = await requiredByTargetOf(questions, TEMPLATES_ROOT);
  const schema = schemaFor(QUESTIONS, requiredByTarget);
  const validate = new Ajv2020({ allowUnionTypes: true })
    .compile(JSON.parse(schema));
  const plan = defaultPlanOf(shell, questions, catalog);
  const text = configRecord(plan, () => {
    return shellOffersOf(questions, catalog);
  });
  const record: unknown = JSON.parse(text);
  // A reviver returning undefined drops the key; only the project carries it.
  const without: unknown = JSON.parse(text, (key: string, value: unknown) => {
    return key === offered ? undefined : value;
  });

  const valid = validate(record);
  const validWithout = validate(without);
  const offeredKey = `"${offered}":`;

  expect(text).toContain(offeredKey);
  expect(valid).toBe(true);
  expect(validWithout).toBe(false);
});
