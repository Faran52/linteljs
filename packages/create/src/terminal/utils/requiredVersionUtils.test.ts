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

import { type Tree } from '../../verify/constants';
import { PEER_NEEDS } from '../constants';

import {
  type AskedMove,
  askedMovesOf,
  isFloorMissed,
  isRefusedTypescript,
  lineOf,
  requiredNoticesOf,
  requiredRunOf,
} from './requiredVersionUtils';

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

const REMOVED: Change = {
  kind: 'remove',
  path: 'plugins/linteljs/old.ts',
  needsApproval: false,
};

const ESLINT: AskedMove = {
  name: 'eslint',
  from: '^9.39.0',
  to: '^10.17.0',
};

const NONE: World = new Map();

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

it('notes why a package moves, where there is a why', () => {
  const plain = lineOf('zod: 3 -> 4', []);
  const noted = lineOf('zod: 3 -> 4', ['a', 'b']);

  expect(plain).toBe('\n    zod: 3 -> 4');
  expect(noted).toBe('\n    zod: 3 -> 4 (a; b)');
});

it.each([
  [
    '~5.9.3',
    true,
    true,
  ],
  [
    '~6.0.2',
    false,
    false,
  ],
  [
    '~7.1.2',
    true,
    false,
  ],
  [
    'latest',
    true,
    true,
  ],
  [
    '<6',
    true,
    true,
  ],
  [
    'catalog:legacy',
    true,
    true,
  ],
])('says whether the setup refuses TypeScript %s, and whether it may be below 6', (range, refused, missed) => {
  const isRefused = isRefusedTypescript(range);
  const isMissed = isFloorMissed(range);

  expect(isRefused).toBe(refused);
  expect(isMissed).toBe(missed);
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
    const ours: Tree = {
      writes: [{
        path: 'package.json',
        content: JSON.stringify({ devDependencies: OURS }),
        source: 'assemble/write/package-json',
      }],
      projects: [],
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
    }, isYes, 'Upgrade it first.');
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
  Upgrade it first.`);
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

  it('takes TypeScript 6 for a range that does not say which it installs', () => {
    const { taken, notices } = takenFrom({ typescript: 'latest' }, false);
    const notice = notices.join('');

    expect(taken).toStrictEqual(['typescript']);

    expect(notice).toContain(
      'typescript: latest -> ~6.0.3 (linteljs needs 6.0, and this range does not say which version it installs)',
    );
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
  const path = join(import.meta.dirname, '../../../../eslint-config/package.json');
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
  const root = join(import.meta.dirname, '../../../../..');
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
