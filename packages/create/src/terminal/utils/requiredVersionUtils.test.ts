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
  isRefusedTypescript,
  lineOf,
  needsOf,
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

it('gives no need of a package the setup does not list', () => {
  const move: AskedMove = {
    name: 'react',
    from: '^18.3.1',
    to: '^19.3.1',
  };
  const packages = { 'react-router': '^8.5.5' };
  const listed = needsOf(move, packages, packages);
  const unlisted = needsOf(move, packages, {});

  expect(listed).toStrictEqual(['react-router 8 needs 19.2 or later, and npm refuses to install them together']);
  expect(unlisted).toStrictEqual([]);
});

it('notes why a package moves, where there is a why', () => {
  const plain = lineOf('zod: 3 -> 4', []);
  const noted = lineOf('zod: 3 -> 4', ['a', 'b']);

  expect(plain).toBe('\n    zod: 3 -> 4');
  expect(noted).toBe('\n    zod: 3 -> 4 (a; b)');
});

it.each([
  ['~5.9.3', true],
  ['~6.0.2', false],
  ['^6.0.0', false],
  ['>=6 <7', false],
  ['~6.1.0', true],
  ['~7.1.2', true],
  ['>=6', true],
  ['latest', true],
  ['<6', true],
  ['catalog:legacy', true],
])('says whether the setup refuses TypeScript %s', (range, expected) => {
  const isRefused = isRefusedTypescript(range);

  expect(isRefused).toBe(expected);
});

describe('requiredRunOf', () => {
  const OURS = {
    '@angular/build': '~22.3.2',
    '@angular/compiler-cli': '^22.3.4',
    '@angular/core': '^22.3.4',
    '@astrojs/node': '^11.2.2',
    '@astrojs/react': '^7.1.11',
    '@astrojs/solid-js': '^8.0.1',
    '@astrojs/svelte': '^9.1.7',
    '@astrojs/vue': '^7.1.7',
    '@linteljs/eslint-config': '^2.0.0',
    '@nanostores/react': '^2.0.1',
    '@nanostores/vue': '^1.1.0',
    '@next/eslint-plugin-next': '^16.5.3',
    '@nuxt/test-utils': '^4.5.0',
    '@react-router/dev': '^8.5.5',
    '@solidjs/testing-library': '1.0.0-rc.2',
    '@solidjs/vite-plugin': '^3.0.1',
    '@sveltejs/adapter-auto': '^10.0.0',
    '@sveltejs/kit': '^3.7.0',
    '@sveltejs/vite-plugin-svelte': '^7.4.0',
    '@tanstack/angular-form': '^1.33.6',
    '@tanstack/angular-query': '^5.108.9',
    '@tanstack/react-form': '^1.33.6',
    '@tanstack/react-query': '^5.108.9',
    '@tanstack/react-router': '^1.171.0',
    '@tanstack/svelte-form': '^1.33.6',
    '@tanstack/svelte-query': '^6.4.12',
    '@tanstack/vue-form': '^1.33.6',
    '@testing-library/react': '^16.3.3',
    '@testing-library/react-native': '^14.1.1',
    '@vitejs/plugin-react': '^6.3.1',
    '@vitejs/plugin-vue': '^6.1.2',
    '@vitest/eslint-plugin': '^1.6.28',
    '@vue/test-utils': '^2.6.0',
    'astro': '^7.5.3',
    'eslint': '^10.17.0',
    'eslint-plugin-react-hooks': '^7.1.1',
    'eslint-plugin-vue': '^10.14.0',
    'husky': '^9.1.7',
    'msw': '^3.0.13',
    'next': '^16.5.3',
    'nuxt': '^4.7.1',
    'pinia': '^4.1.1',
    'react': '^19.3.1',
    'react-native': '0.88.2',
    'react-native-css': '4.0.0-rc.1',
    'react-redux': '^9.3.2',
    'react-router': '^8.5.5',
    'solid-js': '^2.0.6',
    'svelte': '^5.63.0',
    'test-renderer': '^1.3.3',
    'typescript': '~6.0.3',
    'vite': '^8.4.5',
    'vitest': '^5.1.2',
    'vue': '^3.5.48',
    'vue-router': '^5.7.6',
    'zustand': '^5.1.0',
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

    let rounds = 0;

    const run = requiredRunOf(NONE, ours, [manifestChange(OURS)], (taken) => {
      rounds += 1;

      // No case here needs more, so a run that never settles fails at once.
      expect(rounds).toBeLessThan(10);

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

  it('takes a package once that stays where it is all the same', () => {
    const ours: Tree = {
      writes: [],
      projects: [],
    };
    const kept = [manifestChange({ typescript: '~5.9.2' })];
    const { taken } = requiredRunOf(NONE, ours, [manifestChange(OURS)], () => {
      return kept;
    }, false, 'Upgrade it first.');

    expect(taken).toStrictEqual(['typescript']);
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
    const { taken, lines } = takenFrom({ husky: '^8.0.3' });

    expect(taken).toStrictEqual(['husky']);

    expect(lines).toStrictEqual([
      '\n    husky: ^8.0.3 -> ^9.1.7 (the husky command needs 9.0 or later, and installs no commit hook below it)',
    ]);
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

  it('names each framework it stops for, and moves nothing', () => {
    const held = {
      '@testing-library/react-native': '^14.1.1',
      'react': '^18.3.1',
      'react-native': '0.77.3',
      'vite': '^5.4.0',
      'vitest': '^5.1.2',
    };
    const {
      changes,
      taken,
      stop,
    } = takenFrom(held);

    expect(taken).toStrictEqual([]);

    expect(changes).toStrictEqual([manifestChange({
      '@vitest/eslint-plugin': '^1.6.28',
      ...held,
    })]);

    expect(stop).toContain(`Nothing was written.
    react: ^18.3.1 -> ^19.3.1 (@testing-library/react-native 14 needs 19.0 or later, and npm refuses to install them \
together)
    react-native: 0.77.3 -> 0.88.2 (@testing-library/react-native 14 needs 0.78 or later, and npm refuses to install \
them together)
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

  it.each(['latest', '<6'])('takes TypeScript 6 for %s, which does not say which it installs', (range) => {
    const { taken, notices } = takenFrom({ typescript: range }, false);
    const notice = notices.join('');

    expect(taken).toStrictEqual(['typescript']);

    expect(notice).toContain(
      `typescript: ${range} -> ~6.0.3 (linteljs needs 6.0, and this range does not say which version it installs)`,
    );
  });

  it.each(['>=5.8', '6 || 7'])('takes TypeScript 6 for %s, and gives the one reason that is true of it', (range) => {
    const { taken, lines } = takenFrom({
      ...OURS,
      typescript: range,
    }, false);

    expect(taken).toStrictEqual(['typescript']);

    expect(lines).toStrictEqual([
      `\n    typescript: ${range} -> ~6.0.3 (linteljs needs 6.0, and this range lets in a later major, which `
      + 'typescript-eslint refuses)',
    ]);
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

  // At every version the setup has but one, so each package that asks for a newer one is there to say so.
  it.each([
    [
      '@angular/core',
      '^18.2.0',
      '^22.3.4',
      [
        '@angular/build 22 needs 22.0 or later',
        '@angular/compiler-cli 22 needs 22.0 or later',
        '@tanstack/angular-form 1 needs 19.0 or later',
        '@tanstack/angular-query 5 needs 20.0 or later',
      ],
    ],
    [
      '@sveltejs/kit',
      '^1.30.0',
      '^3.7.0',
      [
        '@sveltejs/adapter-auto 10 needs 3.4 or later',
        'vite 8 needs 2.0 or later',
      ],
    ],
    [
      'astro',
      '^6.4.0',
      '^7.5.3',
      [
        '@astrojs/node 11 needs 7.0 or later',
        '@astrojs/react 7 needs 7.0 or later',
        '@astrojs/solid-js 8 needs 7.0 or later',
        '@astrojs/svelte 9 needs 7.0 or later',
        '@astrojs/vue 7 needs 7.0 or later',
      ],
    ],
    [
      'nuxt',
      '^2.18.0',
      '^4.7.1',
      ['@nuxt/test-utils 4 needs 3.0 or later'],
    ],
    [
      'react',
      '^16.14.0',
      '^19.3.1',
      [
        '@nanostores/react 2 needs 18.0 or later',
        '@tanstack/react-form 1 needs 17.0 or later',
        '@tanstack/react-query 5 needs 18.0 or later',
        '@tanstack/react-router 1 needs 18.0 or later',
        '@testing-library/react 16 needs 18.0 or later',
        '@testing-library/react-native 14 needs 19.0 or later',
        'react-native-css 4 needs 19.0 or later',
        'react-redux 9 needs 18.0 or later',
        'react-router 8 needs 19.2 or later',
        'test-renderer 1 needs 19.0 or later',
        'zustand 5 needs 18.0 or later',
      ],
    ],
    [
      'react-native',
      '0.77.3',
      '0.88.2',
      [
        '@testing-library/react-native 14 needs 0.78 or later',
        'react-native-css 4 needs 0.81 or later',
      ],
    ],
    [
      'react-router',
      '^7.9.0',
      '^8.5.5',
      ['@react-router/dev 8 needs 8.5 or later'],
    ],
    [
      'solid-js',
      '^1.9.0',
      '^2.0.6',
      [
        '@astrojs/solid-js 8 needs 2.0 or later',
        '@solidjs/testing-library 1 needs 2.0 or later',
        '@solidjs/vite-plugin 3 needs 2.0 or later',
      ],
    ],
    [
      'svelte',
      '^4.2.0',
      '^5.63.0',
      [
        '@astrojs/svelte 9 needs 5.43 or later',
        '@sveltejs/kit 3 needs 5.57 or later',
        '@sveltejs/vite-plugin-svelte 7 needs 5.46 or later',
        '@tanstack/svelte-form 1 needs 5.0 or later',
        '@tanstack/svelte-query 6 needs 5.25 or later',
      ],
    ],
    [
      'vue',
      '^2.7.0',
      '^3.5.48',
      [
        '@astrojs/vue 7 needs 3.5 or later',
        '@nanostores/vue 1 needs 3.3 or later',
        '@tanstack/vue-form 1 needs 3.4 or later',
        '@vitejs/plugin-vue 6 needs 3.2 or later',
        '@vue/test-utils 2 needs 3.0 or later',
        'pinia 4 needs 3.5 or later',
        'vue-router 5 needs 3.5 or later',
      ],
    ],
  ])('stops an app written in an older %s, naming all that ask for a newer one', (name, from, to, needs) => {
    const { lines, stop } = takenFrom({
      ...OURS,
      [name]: from,
    });
    const why = needs.join(' and ');

    expect(lines).toStrictEqual([]);
    expect(stop).toContain(`\n    ${name}: ${from} -> ${to} (${why}, and npm refuses to install them together)\n`);
  });

  it.each([
    [
      '@sveltejs/vite-plugin-svelte',
      '^6.2.0',
      '^7.4.0',
      ['vite 8 needs 7.0 or later'],
    ],
    [
      '@vitejs/plugin-vue',
      '^5.2.0',
      '^6.1.2',
      ['vite 8 needs 6.0 or later'],
    ],
    [
      'eslint-plugin-vue',
      '^9.33.0',
      '^10.14.0',
      ['eslint 10 needs 10.8 or later'],
    ],
    [
      'vite',
      '^6.3.0',
      '^8.4.5',
      [
        '@react-router/dev 8 needs 7.0 or later',
        '@solidjs/vite-plugin 3 needs 8.0 or later',
        '@sveltejs/vite-plugin-svelte 7 needs 8.0 or later',
        '@vitejs/plugin-react 6 needs 8.0 or later',
        'vitest 5 needs 6.4 or later',
      ],
    ],
  ])('moves an older %s, naming all that ask for a newer one', (name, from, to, needs) => {
    const { lines, stop } = takenFrom({
      ...OURS,
      [name]: from,
    });
    const why = needs.join(' and ');

    expect(lines).toStrictEqual([
      `\n    ${name}: ${from} -> ${to} (${why}, and npm refuses to install them together)`,
    ]);

    expect(stop).toBeNull();
  });

  it('gives every reason TypeScript moves for', () => {
    const { lines } = takenFrom({
      ...OURS,
      typescript: '~5.7.3',
    });

    expect(lines).toStrictEqual(['\n    typescript: ~5.7.3 -> ~6.0.3 (linteljs needs 6.0 or later; tsconfig.json needs '
      + '5.8 or later, and check fails without it; @angular/build 22 needs 6.0 or later and @vitest/eslint-plugin 1 '
      + 'needs 6.0 or later and msw 3 needs 5.9 or later, and npm refuses to install them together)']);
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
