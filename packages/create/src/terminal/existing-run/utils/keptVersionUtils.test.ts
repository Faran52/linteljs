import { expect, it } from 'vitest';

import { type Change, type World } from '@reconcile/types';

import { type AskedMove } from '../../utils/requiredVersionUtils';

import {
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

it('asks about every package at once, and says which move goes down and what ours needs', () => {
  const moves = [
    ESLINT,
    moveOf('typescript', '~7.1.2', '~6.0.3'),
    moveOf('husky', '^8.0.3', '^9.1.7'),
    moveOf('tsdown', '^0.22.0', '^0.23.11'),
  ];
  const question = moveQuestionOf(moves, runOf([]), {
    lines: [],
    stop: null,
  });

  expect(question).toBe(`Move these packages to the major version linteljs sets up? No keeps yours.
    eslint: ^9.39.0 -> ^10.17.0 (the lint config needs 10.0 or later, and check fails without it)
    typescript: ~7.1.2 -> ~6.0.3 (a step down; the lint config needs a version below 6.1, and check fails without it)
    husky: ^8.0.3 -> ^9.1.7 (the husky command needs 9.0 or later, and installs no commit hook below it)
    tsdown: ^0.22.0 -> ^0.23.11
`);
});

it.each<[string, readonly string[], string | null, string]>([
  [
    'what moves on a no as well',
    ['\n    typescript: ~5.9.3 -> ~6.0.3', '\n    husky: ^8.0.3 -> ^9.1.7'],
    null,
    `No keeps yours.
    eslint: ^9.39.0 -> ^10.17.0 (the lint config needs 10.0 or later, and check fails without it)
  linteljs requires TypeScript 6, so these move whichever you answer:
    typescript: ~5.9.3 -> ~6.0.3
    husky: ^8.0.3 -> ^9.1.7
`,
  ],
  [
    'that a no stops the run',
    ['\n    @angular/build: ^21.1.0 -> ~22.3.2'],
    'stopped',
    `linteljs requires TypeScript 6, which needs a newer major version of your framework here, so No stops the run and \
writes nothing.
    eslint: ^9.39.0 -> ^10.17.0 (the lint config needs 10.0 or later, and check fails without it)
`,
  ],
])('says %s', (_, lines, stop, expected) => {
  const question = moveQuestionOf([ESLINT], runOf([]), {
    lines,
    stop,
  });

  expect(question).toBe(`Move these packages to the major version linteljs sets up? ${expected}`);
});

it('says what was left, what of ours reads it, and how to take it', () => {
  const kept = [
    LINT_CONFIG,
    REMOVED,
    manifestChange({ eslint: '^9.39.0' }),
  ];
  const notices = keptNoticesOf([ESLINT, moveOf('zod', '^3.0.0', '^4.6.7')], runOf(kept));

  expect(notices).toStrictEqual([`package.json keeps your version of these packages:
    eslint: ^9.39.0, where linteljs sets up ^10.17.0 (used by eslint.config.ts, the script lint; \
the lint config needs 10.0 or later, and check fails without it)
    zod: ^3.0.0, where linteljs sets up ^4.6.7
  To take them, set those versions in package.json and install, or run create --existing without \
--yes in a terminal and answer Yes.`]);
});

it('names each script that runs a package, and no file it removes', () => {
  const manifest = JSON.stringify({
    scripts: {
      'lint': 'eslint .',
      'lint:fix': 'eslint . --fix',
    },
    devDependencies: { eslint: '^9.39.0' },
  });
  const removed: Change = {
    ...REMOVED,
    path: 'eslint.config.ts',
  };
  const run: KeptRun = {
    ...runOf([removed]),
    world: new Map([['package.json', manifest]]),
  };
  const [notice] = keptNoticesOf([ESLINT], run);

  expect(notice).toContain('(used by the scripts lint, lint:fix; the lint config needs');
});

it('says why a package goes in at an older major', () => {
  const move = moveOf('@vitest/coverage-v8', '^4.0.0', '^5.1.2');
  const [notice] = keptNoticesOf([move], runOf([]));

  expect(notice).toContain('@vitest/coverage-v8: ^4.0.0, where linteljs sets up ^5.1.2 (added to match your vitest');
});

it('says nothing where every version moved unasked', () => {
  const notices = keptNoticesOf([], runOf([LINT_CONFIG]));

  expect(notices).toStrictEqual([]);
});

it('names what a package of ours needs, and nothing for one held a major behind', () => {
  const moves = [moveOf('typescript', '~5.9.3', '~6.0.3')];
  const need = `${PLUGIN} 1 needs 6.0 or later, and npm refuses to install them together`;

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
