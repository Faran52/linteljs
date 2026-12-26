import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { rootWithSolid } from '@mocks/solidRoot';
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { angular, angularGroup } from '../../frameworks/angular/angularFramework';
import { astro } from '../../frameworks/astro/astroFramework';
import { next, nextGroup } from '../../frameworks/next/nextFramework';
import { nuxt, nuxtGroup } from '../../frameworks/nuxt/nuxtFramework';
import { react, reactGroup } from '../../frameworks/react/reactFramework';
import { reactNative, reactNativeGroup } from '../../frameworks/react-native/reactNativeFramework';
import { solid, solidGroup } from '../../frameworks/solid/solidFramework';
import { svelte, svelteGroup } from '../../frameworks/svelte/svelteFramework';
import { vue, vueGroup } from '../../frameworks/vue/vueFramework';
import { html } from '../../layers/html/htmlLayer';
import { jest } from '../../layers/jest/jestLayer';
import { playwright } from '../../layers/playwright/playwrightLayer';
import { storybook } from '../../layers/storybook/storybookLayer';
import { vitest } from '../../layers/vitest/vitestLayer';
import { stylex } from '../../libraries/stylex/stylexLibrary';
import { tailwind } from '../../libraries/tailwind/tailwindLibrary';
import { tanstackQuery } from '../../libraries/tanstack-query/tanstackQueryLibrary';
import { tanstackRouter } from '../../libraries/tanstack-router/tanstackRouterLibrary';

import {
  FRAMEWORKS,
  LAYERS,
  withPeer,
} from './loaderUtils';

import type {
  Layer,
  LayerKey,
  LinteljsOptions,
  UiFramework,
} from '../../types';

const EXPO_IGNORES: Layer = [
  {
    name: 'linteljs/expo/ignores',
    ignores: ['dist/*'],
  },
];

const VITE_CRX_IGNORES: Layer = [
  {
    name: 'linteljs/vite-crx/ignores',
    ignores: ['dist/**'],
  },
];

// Each layer the framework spreads, in order, and its import group.
const FRAMEWORK_PARTS: [UiFramework, (() => Layer)[], string[]][] = [
  [
    'react',
    [react],
    reactGroup,
  ],
  [
    'next',
    [react, next],
    nextGroup,
  ],
  [
    'expo',
    [
      reactNative,
      () => {
        return EXPO_IGNORES;
      },
    ],
    reactNativeGroup,
  ],
  [
    'vue',
    [vue],
    vueGroup,
  ],
  [
    'nuxt',
    [vue, nuxt],
    nuxtGroup,
  ],
  [
    'svelte',
    [svelte],
    svelteGroup,
  ],
  [
    'sveltekit',
    [svelte],
    svelteGroup,
  ],
  [
    'solid',
    [solid],
    solidGroup,
  ],
  [
    'angular',
    [angular],
    angularGroup,
  ],
  [
    'analog',
    [angular],
    angularGroup,
  ],
];

const LAYER_BUILDERS: [LayerKey, () => Layer][] = [
  ['tanstackQuery', tanstackQuery],
  ['tanstackRouter', tanstackRouter],
  ['stylex', stylex],
  ['vitest', vitest],
  ['jest', jest],
  ['playwright', playwright],
  ['storybook', storybook],
  ['html', html],
  ['astro', astro],
  [
    'vite-crx',
    () => {
      return VITE_CRX_IGNORES;
    },
  ],
];

const notFound = (): Promise<never> => {
  const error = new Error("Cannot find package 'eslint-plugin-playwright' imported from /project/dist/playwright.mjs");

  return Promise.reject(error);
};

describe('FRAMEWORKS', () => {
  it('loads every framework named below', () => {
    const withParts = FRAMEWORK_PARTS
      .map(([framework]) => {
        return framework;
      });

    const actual = Object.keys(FRAMEWORKS);
    expect(actual).toEqual(withParts);
  });

  it.each(FRAMEWORK_PARTS)('loads %s', async (framework, layers, group) => {
    const actual = await FRAMEWORKS[framework]({});
    const layer = layers
      .flatMap((build) => {
        return build();
      });

    const expected = {
      layer,
      group,
    };
    expect(actual).toEqual(expected);
  });

  it('loads the Solid 1 preset for a root that installs Solid 1', async () => {
    const root = await rootWithSolid('1.9.21');
    const { layer } = await FRAMEWORKS.solid({ root });

    const solidOne = solid({ root });
    expect(layer).toEqual(solidOne);

    const solidTwo = solid();
    expect(layer).not.toEqual(solidTwo);
  });
});

describe('LAYERS', () => {
  it.each(LAYER_BUILDERS)('loads %s', async (key, build) => {
    const actual = await LAYERS[key]({});

    const expected = build();
    expect(actual).toEqual(expected);
  });

  it('hands tailwind the entry point it was given, and none when it was given none', async () => {
    const withEntryPoint = await LAYERS.tailwind({ tailwind: { entryPoint: 'src/styles/app.css' } });
    expect(withEntryPoint).toEqual(tailwind('src/styles/app.css'));

    const withoutEntryPoint = await LAYERS.tailwind({ styling: 'tailwind' });
    expect(withoutEntryPoint).toEqual(tailwind());
  });

  it.each<LinteljsOptions>([
    { framework: 'angular' },
    { framework: 'analog' },
    { framework: 'astro', islands: ['angular'] },
  ])('hands tailwind the templates of Angular: %j', async (options) => {
    const layer = await LAYERS.tailwind(options);

    expect(layer).toEqual(tailwind(undefined, ['**/*.html']));
  });
});

describe('withPeer', () => {
  const PNPM_AGENT = 'pnpm/12.9.0 npm/? node/v26.0.0 darwin arm64';
  const NPM_AGENT = 'npm/11.0.0 node/v26.0.0 darwin arm64';
  const roots: string[] = [];

  afterEach(async () => {
    vi.unstubAllEnvs();

    for (const root of roots.splice(0)) {
      await rm(root, { recursive: true, force: true });
    }
  });

  it.each([
    ['pnpm/12.9.0 npm/? node/v26.0.0 darwin arm64', 'pnpm add -D eslint-plugin-playwright'],
    ['yarn/4.9.0 npm/? node/v26.0.0 darwin arm64', 'yarn add -D eslint-plugin-playwright'],
    ['bun/1.3.0 npm/? node/v26.0.0 darwin arm64', 'bun add -d eslint-plugin-playwright'],
    ['npm/11.0.0 node/v26.0.0 darwin arm64', 'npm install -D eslint-plugin-playwright'],
  ])('names the option, the peer and the command under %s', async (agent, command) => {
    vi.stubEnv('npm_config_user_agent', agent);

    const missing = withPeer('e2e: "playwright"', notFound);

    await expect(missing).rejects.toThrow(
      `@linteljs/eslint-config: e2e: "playwright" needs eslint-plugin-playwright. Install it with: ${command}`,
    );
  });

  it('keeps the failure it explains as the cause', async () => {
    const missing = withPeer('playwright', notFound);

    await expect(missing).rejects.toHaveProperty('cause.message', expect.stringContaining('Cannot find package'));
  });

  it('falls back to npm when no package manager ran it', async () => {
    vi.stubEnv('npm_config_user_agent', undefined);

    const missing = withPeer('playwright', notFound);

    await expect(missing).rejects.toThrow(/Install it with: npm install -D eslint-plugin-playwright$/);
  });

  const rootWith = async (files: Record<string, string>, agent: string | undefined): Promise<string> => {
    const prefix = join(tmpdir(), 'linteljs-manager-');
    const root = await mkdtemp(prefix);
    roots.push(root);

    for (const [name, text] of Object.entries(files)) {
      await writeFile(join(root, name), text);
    }

    vi.stubEnv('npm_config_user_agent', agent);

    return root;
  };

  it('takes the manager root package.json declares first', async () => {
    const files = {
      'package.json': JSON.stringify({ packageManager: 'yarn@4.9.0' }),
      'pnpm-lock.yaml': '',
    };

    const root = await rootWith(files, PNPM_AGENT);
    const missing = withPeer('playwright', notFound, root);

    await expect(missing).rejects.toThrow('Install it with: yarn add -D eslint-plugin-playwright');
  });

  it('takes the lockfile in root when package.json declares no known manager', async () => {
    const files = {
      'package.json': JSON.stringify({ packageManager: 'deno@2.0.0' }),
      'bun.lock': '',
    };

    const root = await rootWith(files, PNPM_AGENT);
    const missing = withPeer('playwright', notFound, root);

    await expect(missing).rejects.toThrow('Install it with: bun add -d eslint-plugin-playwright');
  });

  it.each([
    [
      'pnpm-lock.yaml',
      NPM_AGENT,
      'pnpm add -D',
    ],
    [
      'yarn.lock',
      NPM_AGENT,
      'yarn add -D',
    ],
    [
      'bun.lock',
      NPM_AGENT,
      'bun add -d',
    ],
    [
      'bun.lockb',
      NPM_AGENT,
      'bun add -d',
    ],
    [
      'package-lock.json',
      PNPM_AGENT,
      'npm install -D',
    ],
    [
      'npm-shrinkwrap.json',
      PNPM_AGENT,
      'npm install -D',
    ],
  ])('takes %s over the user agent %s', async (lockfile, agent, command) => {
    const root = await rootWith({ [lockfile]: '' }, agent);
    const missing = withPeer('playwright', notFound, root);

    await expect(missing).rejects.toThrow(`Install it with: ${command} eslint-plugin-playwright`);
  });

  it.each([
    ['packageManager', { 'package.json': JSON.stringify({ packageManager: 'pnpm@12.9.0' }) }],
    ['lockfile', { 'pnpm-lock.yaml': '' }],
  ])('takes the %s of the workspace above a project that names no manager', async (_, files) => {
    const root = await rootWith(files, NPM_AGENT);
    const project = join(root, 'packages', 'web');
    await mkdir(project, { recursive: true });
    await writeFile(join(project, 'package.json'), '{}');

    const missing = withPeer('playwright', notFound, project);

    await expect(missing).rejects.toThrow('Install it with: pnpm add -D eslint-plugin-playwright');
  });

  it('takes the lockfile of the project over what the workspace above declares', async () => {
    const root = await rootWith({ 'package.json': JSON.stringify({ packageManager: 'pnpm@12.9.0' }) }, NPM_AGENT);
    const project = join(root, 'web');
    await mkdir(project);
    await writeFile(join(project, 'yarn.lock'), '');

    const missing = withPeer('playwright', notFound, project);

    await expect(missing).rejects.toThrow('Install it with: yarn add -D eslint-plugin-playwright');
  });

  it('takes no lockfile from above the repository', async () => {
    const home = await rootWith({ 'yarn.lock': '' }, PNPM_AGENT);
    const repository = join(home, 'shop');
    const project = join(repository, 'web');
    await mkdir(project, { recursive: true });
    await writeFile(join(repository, '.git'), 'gitdir: elsewhere\n');

    const missing = withPeer('playwright', notFound, project);

    await expect(missing).rejects.toThrow('Install it with: pnpm add -D eslint-plugin-playwright');
  });

  it('takes the lockfile beside the repository folder', async () => {
    const repository = await rootWith({ 'yarn.lock': '' }, PNPM_AGENT);
    const project = join(repository, 'web');
    await mkdir(join(repository, '.git'));
    await mkdir(project);

    const missing = withPeer('playwright', notFound, project);

    await expect(missing).rejects.toThrow('Install it with: yarn add -D eslint-plugin-playwright');
  });

  it.each([
    '[]',
    'null',
    '1',
    '{"packageManager":1}',
  ])('takes the user agent when root has no lockfile and package.json %s', async (manifest) => {
    const root = await rootWith({ 'package.json': manifest }, PNPM_AGENT);
    const missing = withPeer('playwright', notFound, root);

    await expect(missing).rejects.toThrow('Install it with: pnpm add -D eslint-plugin-playwright');
  });

  it('falls back to npm when root has neither and no package manager ran it', async () => {
    const root = await rootWith({ 'package.json': '{}' }, undefined);
    const missing = withPeer('playwright', notFound, root);

    await expect(missing).rejects.toThrow('Install it with: npm install -D eslint-plugin-playwright');
  });

  it('passes any other failure through untouched', async () => {
    const failing = withPeer('playwright', () => {
      const broken = new Error('broken preset');

      return Promise.reject(broken);
    });

    await expect(failing).rejects.toThrow(/^broken preset$/);
  });
});
