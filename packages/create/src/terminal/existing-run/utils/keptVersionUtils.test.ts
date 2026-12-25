import { join } from 'node:path';

import {
  describe,
  expect,
  it,
} from 'vitest';

import { parsedAs } from '@utils/objectUtils';
import { rankOf } from '@utils/versionUtils';

import { isShare, stringRecordOf } from '@assemble/utils/shareUtils';
import { readIfPresent } from '@disk';
import { type Change, type World } from '@reconcile/types';

import { PEER_NEEDS } from '../../constants';

import {
  type AskedMove,
  askedMovesOf,
  keptNoticesOf,
  type KeptRun,
  moveQuestionOf,
  requiredNoticesOf,
  requiredRunOf,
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
    ['\n    typescript: ~5.9.3 -> ~6.0.3'],
    null,
    `No keeps yours.
    eslint: ^9.39.0 -> ^10.17.0 (the lint config needs 10.0 or later, and check fails without it)
  linteljs requires TypeScript 6, so these move whichever you answer:
    typescript: ~5.9.3 -> ~6.0.3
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

describe('requiredRunOf', () => {
  const OURS = {
    '@angular/build': '~22.3.2',
    '@angular/compiler-cli': '^22.3.4',
    '@angular/core': '^22.3.4',
    '@next/eslint-plugin-next': '^16.5.3',
    '@vitejs/plugin-react': '^6.3.1',
    '@vitest/eslint-plugin': '^1.6.28',
    '@linteljs/eslint-config': '^2.0.0',
    'eslint': '^10.17.0',
    'eslint-plugin-react-hooks': '^7.1.1',
    'husky': '^9.1.7',
    'next': '^16.5.3',
    'react': '^19.3.1',
    'react-router': '^8.5.5',
    'typescript': '~6.0.3',
    'vite': '^8.4.5',
    'vitest': '^5.1.2',
  };

  const takenFrom = (held: Record<string, string>, isYes = true) => {
    const kept = {
      '@vitest/eslint-plugin': '^1.6.28',
      ...held,
    };
    const { tree } = runOf([]);
    const ours = {
      ...tree,
      writes: [{
        path: 'package.json',
        content: JSON.stringify({ devDependencies: OURS }),
        source: 'assemble/write/package-json',
      }],
    };

    const run = requiredRunOf(NONE, ours, [manifestChange(OURS)], (taken) => {
      const moved = Object.entries(OURS)
        .filter(([name]) => {
          return taken.includes(name);
        });

      const change = manifestChange({
        ...kept,
        ...Object.fromEntries(moved),
      });
      const changes = [change];

      return changes;
    }, isYes);
    const notices = requiredNoticesOf(run.lines);
    const required = {
      ...run,
      notices,
    };

    return required;
  };

  it('moves the tools a package of ours needs, and what that brings', () => {
    const { changes, notices } = takenFrom({
      '@vitejs/plugin-react': '^4.3.0',
      'next': '^15.5.0',
      'typescript': '~5.9.2',
      'vite': '^5.4.0',
      'vitest': '^5.1.2',
    });

    const settled = manifestChange({
      '@vitest/eslint-plugin': '^1.6.28',
      '@vitejs/plugin-react': '^6.3.1',
      'next': '^15.5.0',
      'typescript': '~6.0.3',
      'vite': '^8.4.5',
      'vitest': '^5.1.2',
    });

    expect(changes).toStrictEqual([settled]);

    expect(notices).toStrictEqual([`package.json takes the version linteljs sets up for these packages, which it \
cannot do without:
    typescript: ~5.9.2 -> ~6.0.3 (linteljs needs 6.0 or later; @vitest/eslint-plugin 1 needs 6.0 or later, and npm \
refuses to install them together)
    vite: ^5.4.0 -> ^8.4.5 (vitest 5 needs 6.4 or later, and npm refuses to install them together)
    @vitejs/plugin-react: ^4.3.0 -> ^6.3.1 (vite 8 needs 5.2 or later, and npm refuses to install them together)`]);
  });

  it('moves a lint plugin that refuses the ESLint it takes', () => {
    const { notices } = takenFrom({
      'eslint': '^9.39.0',
      'eslint-plugin-react-hooks': '^5.2.0',
    });
    const notice = notices.join('');

    expect(notice).toContain('eslint-plugin-react-hooks: ^5.2.0 -> ^7.1.1 (eslint 10 needs 7.1 or later, and npm');
  });

  it('moves a 1.x lint config, and then what 2 asks of a plugin', () => {
    const { notices } = takenFrom({
      '@linteljs/eslint-config': '^1.5.3',
      '@next/eslint-plugin-next': '^14.2.0',
    });
    const notice = notices.join('');

    expect(notice).toContain('eslint-config: ^1.5.3 -> ^2.0.0 (eslint.config.ts needs 2.0 or later, and check fails');
    expect(notice).toContain('eslint-plugin-next: ^14.2.0 -> ^16.5.3 (@linteljs/eslint-config 2 needs 15.0 or later');
  });

  it('moves a Husky that takes our command and installs no hook', () => {
    const { taken } = takenFrom({ husky: '^8.0.3' });

    expect(taken).toStrictEqual(['husky']);
  });

  it('stops where a package of ours needs a newer framework, naming it and the ways on', () => {
    const { stop } = takenFrom({
      'react': '^18.3.1',
      'react-router': '^8.5.5',
      'typescript': '~5.9.2',
    });

    expect(stop).toBe(`linteljs needs a newer major version of the framework your app is written in, and your \
code may have to change for it. Nothing was written.
    react: ^18.3.1 -> ^19.3.1 (react-router 8 needs 19.2 or later, and npm refuses to install them together)
  Upgrade it first with its own upgrade guide and run this again, or run create --existing without --yes in a terminal \
and answer Yes, which changes the version numbers and not your code.`);
  });

  it.each([true, false])('stops where the need for one comes from a tool it moves, under yes=%s', (isYes) => {
    const { stop } = takenFrom({
      '@angular/build': '^21.1.0',
      '@angular/compiler-cli': '^21.1.0',
      '@angular/core': '^21.1.0',
      'typescript': '~5.9.2',
    }, isYes);

    expect(stop).toContain('@angular/core: ^21.1.0 -> ^22.3.4 (@angular/build 22 needs 22.0 or later and '
      + '@angular/compiler-cli 22 needs 22.0 or later, and npm refuses to install them together)');

    expect(stop).not.toContain('typescript: ');
  });

  it.each([true, false])('takes TypeScript 6 where nothing else asks for it, under yes=%s', (isYes) => {
    const { taken, notices } = takenFrom({
      '@vitest/eslint-plugin': '^0.5.0',
      'typescript': '~5.9.2',
    }, isYes);

    const notice = notices.join('');

    expect(taken).toStrictEqual(['typescript']);
    expect(notice).toContain('typescript: ~5.9.2 -> ~6.0.3 (linteljs needs 6.0 or later)');
  });

  it('leaves the rest of what the setup needs to a no', () => {
    const { taken, stop } = takenFrom({
      'eslint': '^9.39.0',
      'husky': '^8.0.3',
      'react': '^18.3.1',
      'react-router': '^8.5.5',
      'typescript': '~7.1.2',
      'vite': '^5.4.0',
      'vitest': '^5.1.2',
    }, false);

    expect(taken).toStrictEqual(['typescript']);
    expect(stop).toBeNull();
  });

  it('takes a version away where the lint config cannot read it', () => {
    const { notices } = takenFrom({ typescript: '~7.1.2' });

    const notice = notices.join('');

    expect(notice).toContain('typescript: ~7.1.2 -> ~6.0.3 (the lint config needs a version below 6.1');
  });

  it('keeps every version the setup runs with, and says nothing', () => {
    const { changes, notices } = takenFrom({ next: '^15.5.0' });

    expect(changes).toStrictEqual([manifestChange({
      '@vitest/eslint-plugin': '^1.6.28',
      'next': '^15.5.0',
    })]);

    expect(notices).toStrictEqual([]);
  });
});

// Neither plugin without a row has an older major, and `eslint` is in GATE_NEEDS.
it('asks for what each peer of the lint config does, or for more', async () => {
  const path = join(import.meta.dirname, '../../../../../eslint-config/package.json');
  const text = await readIfPresent(path);
  const peers = stringRecordOf(parsedAs(text, isShare) ?? {}, 'peerDependencies');
  const unlisted: string[] = [];

  for (const [name, range] of Object.entries(peers)) {
    const needs = PEER_NEEDS
      .filter((need) => {
        return need.name === name;
      });

    if (needs.length === 0) {
      unlisted.push(name);
    }

    const [least = ''] = range
      .replace(/^>=/u, '')
      .split(' ');

    for (const { version } of needs) {
      const asked = rankOf(version);
      const lowest = rankOf(least);

      expect(asked, name).toBeGreaterThanOrEqual(lowest);
    }
  }

  expect(unlisted).toStrictEqual([
    '@tanstack/eslint-plugin-router',
    '@vitest/eslint-plugin',
    'eslint',
  ]);
});

// Those this workspace installs; the rest of the table is read from the registry by hand.
it.each([
  ['@vitest/eslint-plugin', 'packages/eslint-config'],
  ['eslint-plugin-better-tailwindcss', 'packages/eslint-config'],
  ['stylelint-config-standard', '.'],
  ['vitest', '.'],
])('asks for no older version than the peer range of %s takes', async (by, dir) => {
  const root = join(import.meta.dirname, '../../../../../..');
  const text = await readIfPresent(join(root, dir, 'node_modules', by, 'package.json'));
  const peers = stringRecordOf(parsedAs(text, isShare) ?? {}, 'peerDependencies');
  const needs = PEER_NEEDS
    .filter((need) => {
      return need.by === by;
    });

  expect(needs.length).toBeGreaterThan(0);

  for (const { name, version } of needs) {
    const { [name]: range = '' } = peers;
    const ranks = range
      .split('||')
      .map((part) => {
        const least = part.replace(/^\D+/u, '');

        return rankOf(least);
      });
    const lowest = Math.min(...ranks);
    const asked = rankOf(version);

    expect(asked).toBe(lowest);
  }
});
