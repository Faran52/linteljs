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
  requiredHeadingOf,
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

it('shows the @linteljs versions as a table, one aligned row each, and names every file they are in', () => {
  const offer = upgradesOffer('.', MOVES, ['package.json', 'pnpm-workspace.yaml']);

  expect(offer).toStrictEqual({
    heading: `@linteljs/* versions behind:\n${TABLE}`,
    question: 'Update them in package.json and pnpm-workspace.yaml?',
  });
});

it('shows the lint peers of a project under its dir', () => {
  const offer = peersOffer('apps/web', MOVES, ['package.json', 'pnpm-workspace.yaml']);

  expect(offer).toStrictEqual({
    heading: `apps/web: lint dependencies missing or behind:\n${TABLE}`,
    question: 'apps/web: Add or update them in package.json and pnpm-workspace.yaml?',
  });
});

it('names each file TypeScript 6 goes into', () => {
  const required: RangeMove[] = [{
    name: 'typescript',
    from: '~5.9.3',
    to: '~6.0.3',
  }];
  const heading = requiredHeadingOf('apps/web', [
    {
      path: 'apps/web/package.json',
      required,
    },
    {
      path: 'pnpm-workspace.yaml',
      required,
    },
  ]);

  expect(heading).toBe('apps/web: linteljs requires TypeScript 6, so this run moves it in package.json:\n'
    + '  typescript  ~5.9.3 -> ~6.0.3\nand in pnpm-workspace.yaml:\n  typescript  ~5.9.3 -> ~6.0.3');
});

it('shows once what two catalogs of a file hold alike', () => {
  const [move] = MOVES;
  const twice = [move, move]
    .filter((found) => {
      return found !== undefined;
    });
  const { heading } = peersOffer('.', twice, ['pnpm-workspace.yaml']);

  expect(heading).toBe('lint dependencies missing or behind:\n  eslint  ^9.0.0 -> ^10.0.0');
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
