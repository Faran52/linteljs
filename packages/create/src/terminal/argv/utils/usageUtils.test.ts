import { expect, it } from 'vitest';

import { type CatalogOf } from '@choices/read/catalogs/catalogsReader';
import { type Question } from '@choices/read/manifest/manifestReader';

import { USAGE_WIDTH } from '../constants';

import { answerUsage } from './usageUtils';

const LABEL = { label: 'Value' };

const target: Question = {
  key: 'target',
  flag: 'target',
  prompt: 'Target',
  kind: 'choice',
  scope: 'project',
  default: 'next',
  values: {
    'next': LABEL,
    'astro': LABEL,
    'vite-solid': LABEL,
    'typescript': LABEL,
  },
};

const askedWith = (given: Partial<Question>): Question => {
  const asked: Question = {
    ...target,
    key: 'store',
    flag: 'store',
    values: { zustand: LABEL },
    ...given,
  };

  return asked;
};

// Each target takes the values listed for it, and has no folder for the question where none are.
const catalogsWith = (byTarget: Record<string, string[]>): CatalogOf => {
  return (name) => {
    const store = byTarget[name];
    const catalog = {
      values: store === undefined ? {} : { store },
      defaults: {},
    };

    return catalog;
  };
};

const lineOf = (question: Question, byTarget: Record<string, string[]>): string | undefined => {
  const catalogOf = catalogsWith(byTarget);

  return answerUsage([target, question], catalogOf)
    .split('\n')
    .at(1);
};

it('lines up one line per question, its values and its scope', () => {
  const agents = askedWith({
    key: 'agents',
    flag: 'agents',
    kind: 'multi',
    scope: 'workspace',
    default: [],
    values: { claude: LABEL },
  });
  const text = answerUsage([target, agents], catalogsWith({}));

  expect(text).toBe(
    '  --target <value>  next, astro, vite-solid, typescript\n  --agents <list>   claude (workspace)',
  );
});

it.each([
  [
    'nothing where every target takes it',
    [
      'next',
      'astro',
      'vite-solid',
      'typescript',
    ],
    '',
  ],
  [
    'the one target that takes it',
    ['next'],
    ' (next only)',
  ],
  [
    'the few that take it',
    ['next', 'astro'],
    ' (next and astro only)',
  ],
  [
    'the one that refuses it',
    [
      'next',
      'astro',
      'vite-solid',
    ],
    ' (not on typescript)',
  ],
])('names %s', (_, takers, note) => {
  const entries = takers
    .map((name): [string, string[]] => {
      const entry: [string, string[]] = [name, ['zustand']];

      return entry;
    });
  const line = lineOf(askedWith({}), Object.fromEntries(entries));

  expect(line).toBe(`  --store <value>   zustand${note}`);
});

it('names each of the few that refuse it', () => {
  const wide: Question = {
    ...target,
    values: {
      ...target.values,
      nuxt: LABEL,
    },
  };
  const catalogOf = catalogsWith({
    'next': ['zustand'],
    'astro': ['zustand'],
    'vite-solid': ['zustand'],
  });
  const text = answerUsage([wide, askedWith({})], catalogOf);

  expect(text).toMatch(/zustand \(not on typescript or nuxt\)$/u);
});

it('counts out a target that offers only none, or only values its rules shut', () => {
  const question = askedWith({
    none: LABEL,
    values: {
      zustand: {
        ...LABEL,
        excludes: { target: 'vite-solid' },
      },
    },
  });
  const line = lineOf(question, {
    'next': ['none', 'zustand'],
    'astro': ['zustand'],
    'vite-solid': ['zustand'],
    'typescript': ['none'],
  });

  expect(line).toBe('  --store <value>   zustand (next and astro only)');
});

it('counts in a target where another answer opens the value', () => {
  const question = askedWith({
    values: {
      zustand: {
        ...LABEL,
        requires: { data: 'fetch' },
      },
    },
  });

  const catalogOf: CatalogOf = () => {
    const catalog = {
      values: {
        store: ['zustand'],
        data: ['fetch'],
      },
      defaults: {},
    };

    return catalog;
  };

  const text = answerUsage([target, question], catalogOf);

  expect(text).toMatch(/zustand$/u);
});

it('wraps a long line under its values', () => {
  const names = Array.from({ length: 20 }, (_, index) => {
    return `store-${String(index)}`;
  });
  const entries = names
    .map((name): [string, typeof LABEL] => {
      const entry: [string, typeof LABEL] = [name, LABEL];

      return entry;
    });
  const question = askedWith({ values: Object.fromEntries(entries) });
  const text = answerUsage([target, question], catalogsWith({ next: names }));
  const [, ...lines] = text.split('\n');
  const [first, ...rest] = lines;
  const isFitted = lines
    .every((line) => {
      return line.length <= USAGE_WIDTH;
    });
  const listed = lines
    .map((line) => {
      return line.slice('  --store <value>   '.length);
    })
    .join(' ');

  expect(first).toHaveLength(USAGE_WIDTH);
  expect(rest.length).toBeGreaterThan(0);
  expect(isFitted).toBe(true);
  expect(listed).toBe(`${names.join(', ')} (next only)`);
});
