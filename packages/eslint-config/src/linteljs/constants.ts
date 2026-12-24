import type {
  Framework,
  Layer,
  LayerKey,
  LinteljsOptions,
  ViteCrxIsland,
} from '../types';

// Each layer, the option that asks for it and the value that does; composed in this order, after the frameworks.
export const LAYER_OPTIONS: [LayerKey, keyof LinteljsOptions, string | boolean][] = [
  [
    'tanstackQuery',
    'data',
    'tanstack-query',
  ],
  [
    'tanstackRouter',
    'router',
    'tanstack-router',
  ],
  [
    'tailwind',
    'styling',
    'tailwind',
  ],
  [
    'stylex',
    'styling',
    'stylex',
  ],
  [
    'vitest',
    'testing',
    'vitest',
  ],
  [
    'jest',
    'testing',
    'jest',
  ],
  [
    'playwright',
    'e2e',
    'playwright',
  ],
  [
    'storybook',
    'stories',
    'storybook',
  ],
  [
    'html',
    'html',
    true,
  ],
  [
    'astro',
    'framework',
    'astro',
  ],
  [
    'vite-crx',
    'framework',
    'vite-crx',
  ],
];

export const HOSTS: Framework[] = ['astro', 'vite-crx'];

// Expo's web export; a bare React Native app has no `dist`.
export const EXPO_LAYER: Layer = [
  {
    name: 'linteljs/expo/ignores',
    ignores: ['dist/*'],
  },
];

// crxjs builds to dist.
export const VITE_CRX_LAYER: Layer = [
  {
    name: 'linteljs/vite-crx/ignores',
    ignores: ['dist/**'],
  },
];

// Every option, so a misspelt one is caught rather than ignored, and the values an enumerated one takes;
// for `islands`, each entry's.
export const OPTION_VALUES: Record<keyof LinteljsOptions, string[] | undefined> = {
  root: undefined,
  tsconfig: undefined,
  gitignore: undefined,
  ignores: undefined,
  naming: undefined,
  folderNaming: undefined,
  resolver: undefined,
  aliasExempt: undefined,
  enforceRelativeImports: undefined,
  framework: [
    'react',
    'vue',
    'solid',
    'angular',
    'svelte',
    'next',
    'nuxt',
    'sveltekit',
    'analog',
    'expo',
    'astro',
    'vite-crx',
  ],
  islands: [
    'react',
    'vue',
    'solid',
    'svelte',
    'angular',
  ],
  typescript: undefined,
  html: undefined,
  testing: ['vitest', 'jest'],
  e2e: ['playwright'],
  stories: ['storybook'],
  router: ['tanstack-router'],
  data: ['tanstack-query'],
  styling: ['tailwind', 'stylex'],
  tailwind: undefined,
};

export const VITE_CRX_ISLANDS: ViteCrxIsland[] = [
  'react',
  'vue',
  'solid',
  'svelte',
];

// The farthest a misspelling sits from the name it is told to try.
export const SUGGESTION_DISTANCE = 3;

export const MISSING_PACKAGE = /Cannot find package '([^']+)'/u;

export const NPM_INSTALL = 'npm install -D';

// Keyed by package manager name, as `packageManager` and `npm_config_user_agent` spell it.
export const INSTALL_COMMANDS: [string, string][] = [
  ['npm', NPM_INSTALL],
  ['pnpm', 'pnpm add -D'],
  ['yarn', 'yarn add -D'],
  ['bun', 'bun add -d'],
];

export const LOCKFILES: [string, string][] = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
];
