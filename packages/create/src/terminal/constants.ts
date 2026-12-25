import { HUSKY_FLOOR, TYPESCRIPT_FLOOR } from '@reconcile/run/standard/constants';

export interface PackageNeed {
  // What needs it, as the user reads it.
  readonly by: string;
  readonly name: string;
  readonly version: string;
  // It runs below that version, and not from it on.
  readonly isCeiling?: boolean;
}

export const PNPM_SETTINGS = 'pnpm-workspace.yaml';

export const RELEASE_AGE_ADDED = `${PNPM_SETTINGS} now has pnpm install only releases that are two days old. If pnpm `
  + 'refuses pnpm-lock.yaml over a newer one, run `pnpm purge --lockfile`, which deletes the lockfile and '
  + 'node_modules, and install again, or wait until that release is two days old.';

// The gate fails on another version of these, whatever the answers.
export const GATE_NEEDS: readonly PackageNeed[] = [
  // It imports `linteljs`, which 1.x does not export.
  {
    by: 'eslint.config.ts',
    name: '@linteljs/eslint-config',
    version: '2.0',
  },
  {
    by: 'the lint config',
    name: 'eslint',
    version: '10.0',
  },
  {
    by: 'the lint config',
    name: 'typescript',
    version: '6.1',
    isCeiling: true,
  },
  // `erasableSyntaxOnly`.
  {
    by: 'tsconfig.json',
    name: 'typescript',
    version: '5.8',
  },
];

// What a no takes as well.
export const FLOOR_NEEDS: readonly PackageNeed[] = [
  {
    by: 'linteljs',
    name: 'typescript',
    version: TYPESCRIPT_FLOOR,
  },
];

// An older one takes the bare command, prints its usage and exits 0.
export const HOOK_NEEDS: readonly PackageNeed[] = [
  {
    by: 'the husky command',
    name: 'husky',
    version: HUSKY_FLOOR,
  },
];

// The `peerDependencies` of what a run may add, where they shut out an older major.
export const PEER_NEEDS: readonly PackageNeed[] = [
  {
    by: '@angular/build',
    name: '@angular/core',
    version: '22.0',
  },
  {
    by: '@angular/build',
    name: 'typescript',
    version: '6.0',
  },
  {
    by: '@angular/compiler-cli',
    name: '@angular/core',
    version: '22.0',
  },
  {
    by: '@astrojs/node',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@astrojs/react',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@astrojs/solid-js',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@astrojs/solid-js',
    name: 'solid-js',
    version: '2.0',
  },
  {
    by: '@astrojs/svelte',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@astrojs/svelte',
    name: 'svelte',
    version: '5.43',
  },
  {
    by: '@astrojs/vue',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@astrojs/vue',
    name: 'vue',
    version: '3.5',
  },
  {
    by: '@linteljs/eslint-config',
    name: '@eslint-react/eslint-plugin',
    version: '5.0',
  },
  {
    by: '@linteljs/eslint-config',
    name: '@html-eslint/parser',
    version: '0.35',
  },
  {
    by: '@linteljs/eslint-config',
    name: '@next/eslint-plugin-next',
    version: '15.0',
  },
  {
    by: '@linteljs/eslint-config',
    name: '@stylexjs/eslint-plugin',
    version: '0.19',
  },
  {
    by: '@linteljs/eslint-config',
    name: 'eslint-plugin-astro',
    version: '1.0',
  },
  {
    by: '@linteljs/eslint-config',
    name: 'eslint-plugin-playwright',
    version: '2.0',
  },
  {
    by: '@linteljs/eslint-config',
    name: 'eslint-plugin-storybook',
    version: '10.0',
  },
  {
    by: '@nanostores/react',
    name: 'react',
    version: '18.0',
  },
  {
    by: '@nanostores/vue',
    name: 'vue',
    version: '3.3',
  },
  {
    by: '@nuxt/test-utils',
    name: 'nuxt',
    version: '3.0',
  },
  {
    by: '@react-router/dev',
    name: 'react-router',
    version: '8.5',
  },
  {
    by: '@react-router/dev',
    name: 'vite',
    version: '7.0',
  },
  {
    by: '@solidjs/testing-library',
    name: 'solid-js',
    version: '2.0',
  },
  {
    by: '@solidjs/vite-plugin',
    name: 'solid-js',
    version: '2.0',
  },
  {
    by: '@solidjs/vite-plugin',
    name: 'vite',
    version: '8.0',
  },
  {
    by: '@sveltejs/adapter-auto',
    name: '@sveltejs/kit',
    version: '3.4',
  },
  {
    by: '@sveltejs/kit',
    name: 'svelte',
    version: '5.57',
  },
  {
    by: '@sveltejs/vite-plugin-svelte',
    name: 'svelte',
    version: '5.46',
  },
  {
    by: '@sveltejs/vite-plugin-svelte',
    name: 'vite',
    version: '8.0',
  },
  {
    by: '@tanstack/angular-form',
    name: '@angular/core',
    version: '19.0',
  },
  {
    by: '@tanstack/angular-query',
    name: '@angular/core',
    version: '20.0',
  },
  {
    by: '@tanstack/react-form',
    name: 'react',
    version: '17.0',
  },
  {
    by: '@tanstack/react-query',
    name: 'react',
    version: '18.0',
  },
  {
    by: '@tanstack/react-router',
    name: 'react',
    version: '18.0',
  },
  {
    by: '@tanstack/svelte-form',
    name: 'svelte',
    version: '5.0',
  },
  {
    by: '@tanstack/svelte-query',
    name: 'svelte',
    version: '5.25',
  },
  {
    by: '@tanstack/vue-form',
    name: 'vue',
    version: '3.4',
  },
  {
    by: '@testing-library/react',
    name: 'react',
    version: '18.0',
  },
  {
    by: '@testing-library/react-native',
    name: 'react',
    version: '19.0',
  },
  {
    by: '@testing-library/react-native',
    name: 'react-native',
    version: '0.78',
  },
  {
    by: '@vitejs/plugin-react',
    name: 'vite',
    version: '8.0',
  },
  {
    by: '@vitejs/plugin-vue',
    name: 'vue',
    version: '3.2',
  },
  {
    by: '@vitest/eslint-plugin',
    name: 'typescript',
    version: '6.0',
  },
  {
    by: '@vue/test-utils',
    name: 'vue',
    version: '3.0',
  },
  {
    by: 'eslint',
    name: '@html-eslint/eslint-plugin',
    version: '0.54',
  },
  {
    by: 'eslint',
    name: '@tanstack/eslint-plugin-query',
    version: '5.97',
  },
  {
    by: 'eslint',
    name: 'angular-eslint',
    version: '21.0',
  },
  {
    by: 'eslint',
    name: 'eslint-plugin-better-tailwindcss',
    version: '4.2',
  },
  {
    by: 'eslint',
    name: 'eslint-plugin-jest',
    version: '29.13',
  },
  {
    by: 'eslint',
    name: 'eslint-plugin-jsx-a11y-x',
    version: '0.2',
  },
  {
    by: 'eslint',
    name: 'eslint-plugin-react-hooks',
    version: '7.1',
  },
  {
    by: 'eslint',
    name: 'eslint-plugin-solid',
    version: '0.15',
  },
  {
    by: 'eslint',
    name: 'eslint-plugin-svelte',
    version: '3.15',
  },
  {
    by: 'eslint',
    name: 'eslint-plugin-vue',
    version: '10.8',
  },
  {
    by: 'eslint',
    name: 'eslint-plugin-vuejs-accessibility',
    version: '2.4',
  },
  {
    by: 'eslint',
    name: 'vue-eslint-parser',
    version: '10.3',
  },
  {
    by: 'eslint-plugin-better-tailwindcss',
    name: 'tailwindcss',
    version: '3.3',
  },
  {
    by: 'msw',
    name: 'typescript',
    version: '5.9',
  },
  {
    by: 'pinia',
    name: 'vue',
    version: '3.5',
  },
  {
    by: 'react-native-css',
    name: 'react',
    version: '19.0',
  },
  {
    by: 'react-native-css',
    name: 'react-native',
    version: '0.81',
  },
  {
    by: 'react-redux',
    name: 'react',
    version: '18.0',
  },
  {
    by: 'react-router',
    name: 'react',
    version: '19.2',
  },
  {
    by: 'stylelint-config-standard',
    name: 'stylelint',
    version: '18.0',
  },
  {
    by: 'test-renderer',
    name: 'react',
    version: '19.0',
  },
  {
    by: 'typescript',
    name: '@angular/build',
    version: '22.0',
  },
  {
    by: 'typescript',
    name: '@angular/compiler-cli',
    version: '22.0',
  },
  {
    by: 'vite',
    name: '@sveltejs/kit',
    version: '2.0',
  },
  {
    by: 'vite',
    name: '@sveltejs/vite-plugin-svelte',
    version: '7.0',
  },
  {
    by: 'vite',
    name: '@vitejs/plugin-react',
    version: '5.2',
  },
  {
    by: 'vite',
    name: '@vitejs/plugin-vue',
    version: '6.0',
  },
  {
    by: 'vitest',
    name: 'vite',
    version: '6.4',
  },
  {
    by: 'vue-router',
    name: 'vue',
    version: '3.5',
  },
  {
    by: 'zustand',
    name: 'react',
    version: '18.0',
  },
];

// The first version that takes ESLint 10 of what a run never sets up, and leaves or keeps for the source importing it.
export const LEFT_NEEDS: ReadonlyMap<string, string> = new Map([
  ['@angular-eslint/builder', '21.3'],
  ['@angular-eslint/eslint-plugin', '21.3'],
  ['@angular-eslint/eslint-plugin-template', '21.3'],
  ['@angular-eslint/template-parser', '21.3'],
  ['@angular-eslint/test-utils', '21.3'],
  ['@angular-eslint/utils', '21.3'],
  ['@babel/eslint-parser', '8.0'],
  ['@eslint-community/eslint-plugin-eslint-comments', '4.7'],
  ['@ngrx/eslint-plugin', '21.1'],
  ['@typescript-eslint/eslint-plugin', '8.56'],
  ['@typescript-eslint/parser', '8.56'],
  ['@typescript-eslint/rule-tester', '8.56'],
  ['@typescript-eslint/type-utils', '8.56'],
  ['@typescript-eslint/utils', '8.56'],
  ['eslint-plugin-compat', '6.2'],
  ['eslint-plugin-cypress', '3.2'],
  ['eslint-plugin-jest-dom', '5.6'],
  ['eslint-plugin-jsdoc', '62.7'],
  ['eslint-plugin-promise', '7.3'],
  ['eslint-plugin-testing-library', '7.16'],
]);

// What an app is written in, of the packages a need above names. A new major of one may ask for changes to the app's
// own code.
export const FRAMEWORKS: readonly string[] = [
  '@angular/core',
  '@sveltejs/kit',
  'astro',
  'nuxt',
  'react',
  'react-native',
  'react-router',
  'solid-js',
  'svelte',
  'vue',
];

export const STOPPED = 'linteljs needs a newer major version of the framework your app is written in, and your code '
  + 'may have to change for it. Nothing was written.';

export const TYPESCRIPT = 'typescript';
