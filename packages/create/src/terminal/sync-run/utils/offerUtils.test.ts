import { scriptedPrompter } from '@mocks/scriptedPrompter';
import { silentPrinter } from '@mocks/silentPrinter';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RangeMove } from '@reconcile/types';

import { type MainDeps } from '../../types';

import {
  approvalOf,
  lintConfigOffer,
  type Offer,
  peersOffer,
  prefixOf,
  upgradesOffer,
} from './offerUtils';

const MOVES: RangeMove[] = [
  {
    name: 'eslint',
    from: '^9.0.0',
    to: '^10.0.0',
  },
  {
    name: 'eslint-plugin-vue',
    to: '^10.13.0',
  },
];

const TABLE = '  eslint             ^9.0.0 -> ^10.0.0\n  eslint-plugin-vue  none -> ^10.13.0';

const OFFER: Offer = {
  heading: 'Behind:',
  question: 'Update?',
};

const depsOf = (overrides: Partial<MainDeps> = {}): MainDeps => {
  const deps: MainDeps = {
    prompter: scriptedPrompter().prompter,
    printer: silentPrinter(),
    cwd: '/work/shop',
    isTerminal: true,
    ...overrides,
  };

  return deps;
};

it('prefixes a project\'s lines with its dir, and the root\'s with nothing', () => {
  const web = prefixOf('apps/web');
  const root = prefixOf('.');

  expect(web).toBe('apps/web: ');
  expect(root).toBe('');
});

it('shows the @linteljs versions as a table, one aligned row each', () => {
  const offer = upgradesOffer('.', MOVES);

  expect(offer).toStrictEqual({
    heading: `@linteljs/* versions behind:\n${TABLE}`,
    question: 'Update them in package.json?',
  });
});

it('shows the lint peers of a project under its dir', () => {
  const offer = peersOffer('apps/web', MOVES);

  expect(offer).toStrictEqual({
    heading: `apps/web: lint dependencies missing or behind:\n${TABLE}`,
    question: 'apps/web: Add or update them in package.json?',
  });
});

it('names each config that moves, and its backup', () => {
  const offer = lintConfigOffer('eslint.config.ts', [
    {
      from: 'eslint.config.ts',
      to: 'eslint.config.ts.bak.1',
    },
    {
      from: 'eslint.config.js',
      to: 'eslint.config.js.bak',
    },
  ]);

  expect(offer).toStrictEqual({
    heading: 'Not the ESLint config linteljs writes: eslint.config.ts, eslint.config.js',
    question: 'Move eslint.config.ts to eslint.config.ts.bak.1, eslint.config.js to eslint.config.js.bak '
      + 'and write eslint.config.ts?',
  });
});

describe('approvalOf', () => {
  it('shows the step and accepts it unasked under --yes, terminal or not', async () => {
    const { prompter, messages } = scriptedPrompter();
    const deps = depsOf({
      prompter,
      isTerminal: false,
    });

    const approval = await approvalOf(OFFER, true, deps);

    expect(approval).toBe('approved');
    expect(messages).toStrictEqual([]);
    expect(deps.printer.notice).toHaveBeenCalledExactlyOnceWith('Behind:');
  });

  it('blocks the step where nobody can answer', async () => {
    const { prompter, messages } = scriptedPrompter();
    const deps = depsOf({
      prompter,
      isTerminal: false,
    });

    const approval = await approvalOf(OFFER, false, deps);

    expect(approval).toBe('blocked');
    expect(messages).toStrictEqual([]);
  });

  it.each([['yes', 'approved'], ['no', 'declined']])('takes the answer %s in a terminal', async (answer, expected) => {
    const { prompter } = scriptedPrompter({ 'Update?': [answer] });
    const approval = await approvalOf(OFFER, false, depsOf({ prompter }));

    expect(approval).toBe(expected);
  });
});
