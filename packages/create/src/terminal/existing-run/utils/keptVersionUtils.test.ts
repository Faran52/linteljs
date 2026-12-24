import { expect, it } from 'vitest';

import { type Change, type World } from '@reconcile/types';

import {
  type AskedMove,
  askedMovesOf,
  keptNoticesOf,
  type KeptRun,
  moveQuestionOf,
} from './keptVersionUtils';

const manifestChange = (devDependencies: Record<string, string>): Change => {
  const manifest = {
    scripts: {
      dev: 'vite',
      lint: 'eslint .',
    },
    devDependencies,
  };
  const change: Change = {
    kind: 'update',
    path: 'package.json',
    content: JSON.stringify(manifest),
    needsApproval: false,
  };

  return change;
};

const LINT_CONFIG: Change = {
  kind: 'conflict',
  path: 'eslint.config.ts',
  content: '',
  needsApproval: true,
};

const REMOVED: Change = {
  kind: 'remove',
  path: 'plugins/linteljs/old.ts',
  needsApproval: false,
};

const moveOf = (name: string, from: string, to: string): AskedMove => {
  const move: AskedMove = {
    name,
    from,
    to,
  };

  return move;
};

const ESLINT = moveOf('eslint', '^9.39.0', '^10.17.0');

const NONE: World = new Map();

const PLUGIN = '@vitest/eslint-plugin';

const runOf = (kept: readonly Change[]): KeptRun => {
  const run: KeptRun = {
    world: NONE,
    kept,
    tree: {
      writes: [{
        path: 'package.json',
        content: JSON.stringify({ devDependencies: { [PLUGIN]: '^1.6.28' } }),
        source: 'assemble/write/package-json',
      }],
      projects: [],
    },
  };

  return run;
};

it('finds the packages whose version the answer decides, in the field that lists each', () => {
  const kept = [REMOVED, manifestChange({
    eslint: '^9.39.0',
    jiti: '^2.7.0',
    mine: '^1.0.0',
  })];
  const moved = [manifestChange({
    eslint: '^10.17.0',
    jiti: '^2.7.0',
  })];
  const moves = askedMovesOf(NONE, kept, moved);

  expect(moves).toStrictEqual([ESLINT]);
});

it('reads the package.json a run leaves as it is', () => {
  const world: World = new Map([['package.json', '{ "dependencies": { "eslint": "^9.39.0" } }']]);
  const moves = askedMovesOf(world, [], [manifestChange({ eslint: '^10.17.0' })]);

  expect(moves).toStrictEqual([ESLINT]);
});

it('asks about every package at once, and says which move goes down and what ours needs', () => {
  const moves = [
    ESLINT,
    moveOf('typescript', '~7.1.2', '~6.0.3'),
    moveOf('tsdown', '^0.22.0', '^0.23.11'),
  ];
  const question = moveQuestionOf(moves, runOf([]));

  expect(question).toBe(`Move these packages to the major version linteljs sets up? No keeps yours.
    eslint: ^9.39.0 -> ^10.17.0 (the lint config needs 10.0 or later, and check fails without it)
    typescript: ~7.1.2 -> ~6.0.3 (a step down; the lint config needs one below 6.1, and check fails without it)
    tsdown: ^0.22.0 -> ^0.23.11
`);
});

it('says what was left, what of ours reads it, and how to take it', () => {
  const kept = [
    LINT_CONFIG,
    REMOVED,
    manifestChange({ eslint: '^9.39.0' }),
  ];
  const notices = keptNoticesOf([ESLINT, moveOf('zod', '^3.0.0', '^4.6.7')], runOf(kept));

  expect(notices).toStrictEqual([`package.json keeps your version of these packages:
    eslint: ^9.39.0, where linteljs sets up ^10.17.0 (used by eslint.config.ts, the scripts lint; \
the lint config needs 10.0 or later, and check fails without it)
    zod: ^3.0.0, where linteljs sets up ^4.6.7
  To take them, set those versions in package.json and install, or run create --existing \
alone in a terminal and answer Yes.`]);
});

it('says nothing where every version moved unasked', () => {
  const notices = keptNoticesOf([], runOf([LINT_CONFIG]));

  expect(notices).toStrictEqual([]);
});

it('names what a package of ours needs, and nothing for one held a major behind', () => {
  const moves = [moveOf('typescript', '~5.9.3', '~6.0.3')];
  const need = `${PLUGIN} needs 6.0 or later, and npm refuses to install them together`;

  const noticeWith = (packages: Record<string, string>): string => {
    const run = runOf([manifestChange(packages)]);

    return keptNoticesOf(moves, run)
      .join('');
  };

  const ours = noticeWith({ [PLUGIN]: '^1.6.28' });
  const behind = noticeWith({ [PLUGIN]: '^0.5.0' });
  const absent = noticeWith({});

  expect(ours).toContain(need);
  expect(behind).not.toContain(need);
  expect(absent).not.toContain(need);
});
