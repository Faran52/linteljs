// The files that may name a package in any string: a preset, a plugin, a builder, a type root.
export const CONFIGS: readonly string[] = [
  'angular.json',
  'astro.config.*',
  'commitlint.config.js',
  'jest.config.*',
  'lint-staged.config.js',
  'nuxt.config.ts',
  'react-router.config.ts',
  'stylelint.config.js',
  'tsconfig.json',
  'tsconfig.linteljs.json',
  'tsdown.config.ts',
  'vite.config.*',
  'vitest.config.*',
];

// Their other strings are options and patterns, so only an import counts.
export const MODULES: readonly string[] = [
  'eslint.config.ts',
  'scripts/**',
  'src/typings/**',
  '__mocks__/setupTests.*',
];

// The files that run commands, beside the package.json's scripts.
export const COMMANDS: readonly string[] = ['.husky/**', 'lint-staged.config.js'];

// What a command line says, where the package has another name.
export const PACKAGES_OF: ReadonlyMap<string, string> = new Map([
  ['--coverage', '@vitest/coverage-v8'],
  ['commitlint', '@commitlint/cli'],
  ['ng', '@angular/cli'],
  ['paraglide-js', '@inlang/paraglide-js'],
  ['react-router', '@react-router/dev'],
  ['svelte-kit', '@sveltejs/kit'],
  ['tsc', 'typescript'],
  ['tsr', '@tanstack/router-cli'],
]);

// What a package needs installed beside it, and no file names: a peer, or what its command loads.
export const BESIDE: ReadonlyMap<string, readonly string[]> = new Map([
  ['@angular/build', [
    '@angular/compiler',
    '@angular/compiler-cli',
    '@angular/core',
    'tslib',
  ]],
  ['@analogjs/vite-plugin-angular', ['@angular/build']],
  ['@astrojs/react', ['react', 'react-dom']],
  ['@astrojs/solid-js', ['@solidjs/web', 'solid-js']],
  ['@astrojs/svelte', ['svelte']],
  ['@astrojs/vue', ['vue']],
  ['@nuxt/test-utils', ['happy-dom']],
  ['@solidjs/vite-plugin', ['@solidjs/web', 'solid-js']],
  ['@stylexjs/unplugin', ['unplugin']],
  ['@sveltejs/kit', ['@sveltejs/vite-plugin-svelte']],
  ['@tailwindcss/postcss', ['postcss']],
  ['@testing-library/react', ['@testing-library/dom']],
  ['@testing-library/react-native', ['test-renderer']],
  ['@types/react-dom', ['@types/react']],
  ['@vitejs/plugin-react', ['oxc-transform-react']],
  ['astro', ['@astrojs/check']],
  ['eslint', ['jiti']],
  ['eslint-plugin-astro', ['astro-eslint-parser']],
  ['eslint-plugin-svelte', ['svelte-eslint-parser']],
  ['jest-expo', ['@babel/runtime', '@react-native/jest-preset']],
  ['nuxt', ['rolldown', 'vue-tsc']],
  ['postcss-html', ['postcss']],
  ['react-router', ['react', 'react-dom']],
  ['stylelint-config-recess-order', ['stylelint-order']],
  ['vitest', ['vite']],
]);

export const STRING = /(?<quote>["'`])(?<text>[^"'`\n]*)\k<quote>/gu;

export const IMPORT = /\b(?:from |import |import\()["'](?<text>[^"'\n]+)["']/gu;

// Of a module path, `@scope/name/sub`, and of an Angular builder's `@scope/name:builder` alike.
export const PACKAGE = /^(?:@[^/:]+\/)?[^/:]+/u;
