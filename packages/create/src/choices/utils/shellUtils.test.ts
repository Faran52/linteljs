import { difference } from 'es-toolkit';
import { expect, it } from 'vitest';

import { parseLinteljsConfig, WORKSPACE_KEYS } from '@answers';
import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve';

import { Refused } from '../errors/refused/refusedError';
import { type Catalog, catalogReader } from '../read/catalog/catalogReader';
import { manifestReader, type Question } from '../read/manifest/manifestReader';
import { configRecord } from '../record/config/configRecord';

import {
  shellOf,
  shellOffersOf,
  targetOf,
  targetsOf,
} from './shellUtils';

const target = (values: Question['values']): Question => {
  const question: Question = {
    key: 'target',
    flag: 'target',
    prompt: 'Target',
    kind: 'choice',
    scope: 'project',
    default: 'vite-react',
    values,
  };

  return question;
};

it('names a target value its own shell folder, whatever is asked before it', () => {
  const testing: Question = {
    ...target({ vitest: { label: 'Vitest' } }),
    key: 'testing',
  };
  const questions = [testing, target({ 'vite-react': { label: 'React' } })];
  const shell = shellOf(questions, 'vite-react');

  expect(shell).toBe('vite-react');
});

it('lists the values of the target question alone', () => {
  const testing: Question = {
    ...target({ vitest: { label: 'Vitest' } }),
    key: 'testing',
  };
  const values = {
    next: { label: 'Next' },
    astro: { label: 'Astro' },
  };
  const targets = targetsOf([testing, target(values)]);

  expect(targets).toStrictEqual(['next', 'astro']);
});

it('refuses a target that is no value, and lists the ones there are', () => {
  const values = {
    next: { label: 'Next' },
    astro: { label: 'Astro' },
  };
  const questions = [target(values)];

  const unknown = () => {
    return shellOf(questions, 'gone');
  };

  const inherited = () => {
    return shellOf(questions, 'toString');
  };

  expect(unknown).toThrow(new Refused('--target gone is not offered here; pick from: next, astro'));
  expect(inherited).toThrow(new Refused('--target toString is not offered here; pick from: next, astro'));
});

it('reads the one target answered, and refuses a list', () => {
  const answered = targetOf({ target: 'next' });

  const listed = () => {
    return targetOf({ target: ['next', 'expo'] });
  };

  expect(answered).toBe('next');
  expect(listed).toThrow('--target names one shell');
});

it('offers per question what the shell covers, nothing where it has no folder, and leaves the always-asked out', () => {
  const question = (key: Question['key']): Question => {
    const asked: Question = {
      key,
      flag: key,
      prompt: key,
      kind: 'choice',
      scope: 'project',
      default: '',
      values: {},
    };

    return asked;
  };

  const questions = [
    question('target'),
    question('styling'),
    question('router'),
    question('languages'),
  ];
  const catalog: Catalog = {
    values: { styling: ['css'] },
    languages: ['en'],
    defaults: { store: 'zustand' },
  };

  const offers = shellOffersOf(questions, catalog);

  expect(offers).toEqual({
    offered: {
      styling: ['css'],
      router: [],
      languages: ['en'],
    },
    defaults: { store: 'zustand' },
    required: [
      'target',
      'layout',
      'packageManager',
      'packageManagerVersion',
      'nodeVersion',
      'typeSafety',
      'agents',
      'plugins',
    ],
  });
});

it.each([
  ['vite-react', []],
  ['vite-crx', ['languages']],
  ['expo', []],
])('requires of %s the keys of its default plan and the workspace\'s, less %j', async (shell, conditional) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, shell);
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
  const [project] = plan.projects;
  const kept = difference(Object.keys(project.answers), conditional);
  const expected = new Set([...kept, ...WORKSPACE_KEYS]);

  const { required } = shellOffersOf(questions, catalog);

  const requiredSet = new Set(required);

  expect(requiredSet).toEqual(expected);
  expect(required).toHaveLength(expected.size);
});

it('requires no store of astro, whose one store a Solid host excludes', async () => {
  const questions = await manifestReader();
  const astro = await catalogReader(questions, TEMPLATES_ROOT, 'astro');
  const solid = await catalogReader(questions, TEMPLATES_ROOT, 'vite-solid');
  const astroOffers = shellOffersOf(questions, astro);
  const solidOffers = shellOffersOf(questions, solid);

  expect(astroOffers.offered.store).toEqual(['nanostores']);
  expect(astroOffers.required).not.toContain('store');
  expect(solidOffers.required).toContain('store');
});

// configRecord parses what it writes.
it('records an astro project hosting Solid, which has no store', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'astro');
  const plan = planResolve({
    directory: '/work/app',
    projects: [
      {
        answered: {
          target: 'astro',
          hostedFramework: 'solid',
        },
      },
    ],
    host: {
      packageManager: 'pnpm',
      packageManagerVersion: '12.9.0',
      nodeVersion: '26.0.0',
    },
    install: true,
  }, questions, () => {
    return catalog;
  });

  const offersOf = () => {
    return shellOffersOf(questions, catalog);
  };

  const [project] = plan.projects;
  const text = configRecord(plan, offersOf);

  expect(project.answers.store).toBeUndefined();
  expect(text).not.toContain('nanostores');
});

it('records an extension with no popup, which has no languages, and refuses one that names some', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-crx');
  const plan = planResolve({
    directory: '/work/app',
    projects: [
      {
        answered: {
          target: 'vite-crx',
          surfaces: ['background'],
        },
      },
    ],
    host: {
      packageManager: 'pnpm',
      packageManagerVersion: '12.9.0',
      nodeVersion: '26.0.0',
    },
    install: true,
  }, questions, () => {
    return catalog;
  });

  const offersOf = () => {
    return shellOffersOf(questions, catalog);
  };

  const text = configRecord(plan, offersOf);
  const edited = text.replace('"surfaces"', '"languages": ["ar"], "surfaces"');

  expect(text).not.toContain('languages');

  expect(() => {
    parseLinteljsConfig(edited, offersOf);
  }).toThrow('ar is not an answer for vite-crx');
});
