import {
  type Framework,
  type Router,
  type Store,
  type TestRunner,
  type TestRunnerParts,
} from '@config/types';

// The emitted `@stylistic/max-len`: any looser, and an inlined list like React Native's `ignores` fails its lint.
export const MAX_LINE = 120;

// The scripts `check` chains, in order; `test:coverage` only where the project has tests.
export const STYLE_GLOB = 'src/**/*.css';

export const GATE_SCRIPTS = [
  'lint',
  'lint:types',
  'lint:css',
  'typecheck',
  'test:coverage',
  'build',
];

// Where a framework's package is not named for it, for the Version page's stack row.
export const FRAMEWORK_PACKAGES: Partial<Record<Framework, string>> = {
  solid: 'solid-js',
  angular: '@angular/core',
};

export const SHARED_DEV_DEPENDENCIES = [
  '@commitlint/cli',
  '@commitlint/config-conventional',
  // Declared: a scaffolder without its own copy fails tsc on "Cannot find type definition file for 'node'".
  '@types/node',
  'eslint',
  '@linteljs/eslint-config',
  'husky',
  // ESLint loads `eslint.config.ts` through it.
  'jiti',
  'lint-staged',
  'stylelint',
  'stylelint-config-recess-order',
  'stylelint-config-standard',
  'stylelint-order',
];

// Both exit 1 on an empty run; `coverage` stays strict, since check uses it.
export const TEST_RUNNERS: Record<TestRunner, TestRunnerParts> = {
  vitest: {
    devDependencies: [
      '@vitest/coverage-v8',
      '@vitest/eslint-plugin',
      'vitest',
    ],
    yarnPeers: ['vite'],
    domDevDependencies: ['happy-dom'],
    test: 'vitest run --passWithNoTests',
    coverage: 'vitest run --coverage',
    types: 'vitest/globals',
  },
  jest: {
    devDependencies: [
      '@types/jest',
      'eslint-plugin-jest',
      'jest',
    ],
    yarnPeers: [],
    domDevDependencies: [],
    test: 'jest --passWithNoTests',
    coverage: 'jest --coverage',
    types: 'jest',
  },
};

// `@linteljs/eslint-config`'s peers, held to its package.json by the suite: what `sync` may add or move.
export const ESLINT_CONFIG_PEERS: readonly string[] = [
  '@eslint-react/eslint-plugin',
  '@html-eslint/eslint-plugin',
  '@html-eslint/parser',
  '@next/eslint-plugin-next',
  '@stylexjs/eslint-plugin',
  '@tanstack/eslint-plugin-query',
  '@tanstack/eslint-plugin-router',
  '@vitest/eslint-plugin',
  'angular-eslint',
  'eslint',
  'eslint-plugin-astro',
  'eslint-plugin-better-tailwindcss',
  'eslint-plugin-jest',
  'eslint-plugin-jsx-a11y-x',
  'eslint-plugin-playwright',
  'eslint-plugin-react-hooks',
  'eslint-plugin-solid',
  'eslint-plugin-storybook',
  'eslint-plugin-svelte',
  'eslint-plugin-vue',
  'eslint-plugin-vuejs-accessibility',
  'typescript',
  'vue-eslint-parser',
];

export const HTML_DEV_DEPENDENCIES = ['@html-eslint/eslint-plugin', '@html-eslint/parser'];

export const TANSTACK_QUERY_BINDINGS: Record<Framework, string> = {
  'react': '@tanstack/react-query',
  'next': '@tanstack/react-query',
  'react-native': '@tanstack/react-query',
  'vue': '@tanstack/vue-query',
  'nuxt': '@tanstack/vue-query',
  'svelte': '@tanstack/svelte-query',
  'solid': '@tanstack/solid-query',
  'angular': '@tanstack/angular-query',
};

// TanStack Store's binding re-exports the core; RTK Query ships inside the toolkit.
export const STORE_DEPENDENCIES: Record<Store, readonly string[]> = {
  'zustand': ['zustand'],
  'redux-toolkit': ['@reduxjs/toolkit', 'react-redux'],
  'tanstack-store': [],
  // pinia 4 requires its devtools as a peer, which only pnpm and bun install unasked.
  'pinia': ['pinia', '@vue/devtools-api'],
  'ngrx-signals': ['@ngrx/signals'],
  'nanostores': ['nanostores'],
};

// Svelte reads a nanostores atom through its own store contract, so there is no `@nanostores/svelte`.
export const STORE_BINDINGS: Partial<Record<Store, Partial<Record<Framework, string>>>> = {
  'tanstack-store': {
    'react': '@tanstack/react-store',
    'next': '@tanstack/react-store',
    'react-native': '@tanstack/react-store',
    'vue': '@tanstack/vue-store',
    'nuxt': '@tanstack/vue-store',
    'svelte': '@tanstack/svelte-store',
    'solid': '@tanstack/solid-store',
  },
  'nanostores': {
    react: '@nanostores/react',
    vue: '@nanostores/vue',
    solid: '@nanostores/solid',
  },
};

export const TANSTACK_FORM_BINDINGS: Record<Framework, string> = {
  'react': '@tanstack/react-form',
  'next': '@tanstack/react-form',
  'react-native': '@tanstack/react-form',
  'vue': '@tanstack/vue-form',
  'nuxt': '@tanstack/vue-form',
  'svelte': '@tanstack/svelte-form',
  'solid': '@tanstack/solid-form',
  'angular': '@tanstack/angular-form',
};

export const ROUTER_DEPENDENCIES: Record<Router, string[]> = {
  'react-router': ['react-router'],
  'react-router-framework': [],
  'tanstack-router': ['@tanstack/react-router'],
};

export const ROUTER_DEV_DEPENDENCIES: Record<Router, string[]> = {
  'react-router': [],
  'react-router-framework': [],
  'tanstack-router': ['@tanstack/eslint-plugin-router'],
};

/**
 * Measured with `collect:builds`; Yarn runs install scripts by default and has nothing to approve.
 * `sharp` and `@swc/core` stay: an allowance for an absent package is silent, and removing one buys nothing.
 * Taken before the release-age gate clears them; an exact version lapses once a newer one ages in.
 */
export const EARLY_RELEASES: Record<string, string> = {
  '@nuxt/test-utils': '4.5.0',
};

export const ALLOWED_BUILDS = [
  '@swc/core',
  'fsevents',
  'sharp',
  'unrs-resolver',
];

// A monorepo keeps these at the git root; every other artifact moves into the app's directory.
export const ROOT_DIRECTORIES = [
  '.agents/',
  '.claude/',
  '.cursor/',
  '.gemini/',
  '.github/',
  '.husky/',
  'plugins/',
  'scripts/',
];

export const WORKSPACE_DIRECTORIES = ['apps', 'packages'];

export const WORKSPACE_GLOBS = ['apps/*', 'packages/*'];

// npm, yarn and bun read these only from the root manifest.
export const ROOT_FIELDS = [
  'packageManager',
  'engines',
  'devEngines',
  'overrides',
  'resolutions',
  'trustedDependencies',
  'allowScripts',
] as const;

// Husky and lint-staged run once, at the git root.
export const HOOK_DEV_DEPENDENCIES = [
  '@commitlint/cli',
  '@commitlint/config-conventional',
  'husky',
  'lint-staged',
];

// Inlang reads its plugin by path, not by Node resolution, and only the root's own dependencies land in the
// root's `node_modules` under every manager.
export const INLANG_PLUGIN = '@inlang/plugin-message-format';

// Sorted, as a manifest lists them.
export const ROOT_DEV_DEPENDENCIES = [
  '@commitlint/cli',
  '@commitlint/config-conventional',
  INLANG_PLUGIN,
  '@linteljs/eslint-config',
  '@types/node',
  'eslint',
  'husky',
  'jiti',
  'lint-staged',
  'typescript',
];

// What a package added to a monorepo shares with the workspace; every other answer is the library default.
export const PACKAGE_ANSWERS = [
  'packageManager',
  'packageManagerVersion',
  'nodeVersion',
  'typeSafety',
] as const;

export const ROOT_FILES = [
  'AGENTS.md',
  'CLAUDE.md',
  'README.md',
  'bunfig.toml',
  'commitlint.config.js',
  'linteljs.config.json',
  'pnpm-workspace.yaml',
  '.yarnrc.yml',
];
