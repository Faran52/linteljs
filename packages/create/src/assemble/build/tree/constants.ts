import { type PackageManager } from '@config/types';

// Share keys a shell or shell value sets, each a `<fact>/<value>/` folder in any layer.
export const FACTS = [
  'platform',
  'pageKind',
  'framework',
];

// Its share folds into every tree.
export const COMMON_ROOT = 'common';

// Every project gets this folder; its suites are always left out, and its plugin files follow the agents.
export const PROJECT_ROOT = 'project';

// The rule bodies, written for an agent by the answers.
export const RULES_ROOT = 'fragments/claude-rules';

// The project folder's checker, whose floor the `typeSafety` answer sets.
export const CHECKER_PATH = 'scripts/checkBannedPatterns.ts';

// Read only for a monorepo: `root/` is written at the workspace root, `project/` into each project's dir.
export const WORKSPACE_ROOT = 'workspace';

// The managers whose monorepo pins every dependency once, in the workspace catalog.
export const CATALOG_MANAGERS: readonly PackageManager[] = [
  'pnpm',
  'bun',
];

export const WORKSPACE_GLOBS = [
  'apps/*',
  'packages/*',
];

// What package.json `files` keeps out of the tarball under the project folder.
export const PROJECT_LEFT_OUT = [
  /(?:^|\/)node_modules\//u,
  /(?:^|\/)\.claude-plugin\/types\//u,
  /(?:^|\/)tsconfig(?:\.\w+)?\.json$/u,
];

// Caret ranges; an entry this workspace also installs must be at least its `catalog:` version.
export const VERSIONS: Record<string, string> = {
  // Angular's only route onto vitest.
  '@analogjs/vite-plugin-angular': '^3.0.1',
  '@astrojs/check': '^0.9.12',
  '@astrojs/node': '^11.2.0',
  '@astrojs/react': '^7.1.9',
  '@astrojs/solid-js': '^8.0.1',
  '@astrojs/svelte': '^9.1.6',
  '@astrojs/vue': '^7.1.6',
  'vite': '^8.4.2',
  '@commitlint/cli': '^21.3.0',
  '@commitlint/config-conventional': '^21.3.0',
  '@crxjs/vite-plugin': '^3.0.0',
  '@eslint-react/eslint-plugin': '^5.30.8',
  '@html-eslint/eslint-plugin': '^0.69.0',
  '@html-eslint/parser': '^0.69.0',
  '@inlang/paraglide-js': '^3.5.0',
  '@inlang/plugin-message-format': '^4.6.4',
  // No `zone.js`: signals and `provideBrowserGlobalErrorListeners` are zoneless, the default since Angular 21.
  '@angular/common': '^22.3.2',
  '@angular/compiler': '^22.3.2',
  '@angular/core': '^22.3.2',
  '@angular/forms': '^22.3.2',
  '@angular/platform-browser': '^22.3.2',
  '@angular/router': '^22.3.2',
  // Moves with `@analogjs/vite-plugin-angular`, which reads its internals.
  '@angular/build': '~22.3.0',
  // Floored at the build's minor: a lower cli brings a second devkit, with another chokidar peer.
  '@angular/cli': '^22.3.0',
  '@angular/compiler-cli': '^22.3.2',
  // Pinned under the oxc wasm binding `@angular/build` installs, which ships alphas its own wasm runtime refuses.
  '@emnapi/core': '2.0.0-beta.3',
  '@emnapi/runtime': '2.0.0-beta.3',
  // The one `@angular/build` uses, pinned under `@analogjs/vite-plugin-angular` so the tree has one oxc wasm binding.
  'oxc-parser': '0.158.0',
  'rxjs': '~7.8.2',
  'tslib': '^2.9.1',
  // NgRx 22 peers `@angular/core ^22.0.0`, which is what `ng new` writes.
  '@ngrx/signals': '^22.0.1',
  '@nanostores/react': '^2.0.1',
  '@nanostores/solid': '^1.1.1',
  '@nanostores/vue': '^1.1.0',
  'nanostores': '^1.5.5',
  '@reduxjs/toolkit': '^2.16.0',
  'react-redux': '^9.3.1',
  '@tanstack/react-store': '^0.11.4',
  '@tanstack/solid-store': '^0.11.3',
  '@tanstack/svelte-store': '^0.12.4',
  '@tanstack/vue-store': '^0.11.3',
  '@stylexjs/babel-plugin': '^0.19.2',
  '@stylexjs/postcss-plugin': '^0.19.2',
  '@stylexjs/stylex': '^0.19.2',
  '@stylexjs/unplugin': '^0.19.2',
  // The major that `@stylexjs/unplugin` peers.
  'unplugin': '^2.3.11',
  '@solid-primitives/i18n': '^3.0.1',
  // Exact, and a prerelease: the first release that peers Solid 2.
  '@solidjs/testing-library': '1.0.0-rc.2',
  // The bare plugin, for a host that owns its entry; `sveltekit()` would take it over.
  '@sveltejs/vite-plugin-svelte': '^7.3.3',
  // The PostCSS half, for a target with no vite.config.ts.
  '@tailwindcss/postcss': '^4.3.5',
  '@tailwindcss/vite': '^4.3.5',
  '@tanstack/angular-query': '^5.108.7',
  '@tanstack/eslint-plugin-query': '^5.108.7',
  '@tanstack/react-query': '^5.108.7',
  // Exact, and a prerelease: the first release that peers Solid 2.
  '@tanstack/solid-query': '6.0.0-rc.6',
  '@tanstack/svelte-query': '^6.4.10',
  '@tanstack/vue-query': '^5.108.7',
  // An unbundled peer of the React binding; inherited, pnpm leaves the first render() unresolved.
  '@testing-library/dom': '^10.4.2',
  '@testing-library/react': '^16.3.3',
  '@testing-library/react-native': '^14.1.1',
  '@testing-library/svelte': '^5.4.2',
  '@types/chrome': '^0.3.10',
  '@types/firefox-webext-browser': '^143.0.1',
  '@types/node': '^26.6.11',
  '@types/react': '^19.3.3',
  '@types/react-dom': '^19.3.0',
  '@vitejs/plugin-react': '^6.3.1',
  // That plugin and `@astrojs/react` both peer `<0.157.0`.
  'oxc-transform-react': '~0.156.0',
  '@vitest/coverage-v8': '^5.1.2',
  '@vitest/eslint-plugin': '^1.6.28',
  '@vue/test-utils': '^2.6.0',
  '@nuxt/test-utils': '^4.5.0',
  'angular-eslint': '^22.8.0',
  'astro': '^7.5.1',
  'astro-eslint-parser': '^3.2.0',
  'eslint': '^10.16.0',
  // Not `eslint-config-next`, which bundles plugins the layers already cover.
  '@next/eslint-plugin-next': '^16.5.1',
  // `utils/packageJsonUtils.test.ts` fails the moment the sibling package diverges.
  '@linteljs/eslint-config': '^2.0.0',
  'eslint-plugin-react-hooks': '^7.1.1',
  'eslint-plugin-astro': '^3.2.3',
  'eslint-plugin-jsx-a11y-x': '^0.2.1',
  'eslint-plugin-better-tailwindcss': '^4.12.0',
  '@stylexjs/eslint-plugin': '^0.19.2',
  'eslint-plugin-solid': '^0.20.1',
  'eslint-plugin-svelte': '^3.24.1',
  '@vitejs/plugin-vue': '^6.1.1',
  'eslint-plugin-vue': '^10.13.0',
  'eslint-plugin-vuejs-accessibility': '^2.6.3',
  'happy-dom': '^21.0.4',
  'husky': '^9.1.7',
  'jiti': '^2.7.0',
  'lint-staged': '^17.7.0',
  'postcss-html': '^2.0.1',
  'next': '^16.5.1',
  'next-intl': '^4.17.1',
  // At exactly what the SDK's own template pins, which `expo-doctor` checks. docs/DESIGN.md has why.
  'expo': '~58.1.2',
  'react-native': '0.88.2',
  // react-native's cli plugin peers its own release exactly and worklets peers `*`; declared, both resolve to it.
  '@react-native/metro-config': '0.88.2',
  // What the SDK's `bundledNativeModules` pins; its `@react-native/jest-preset` peer is the react-native release.
  'jest-expo': '~58.0.16',
  '@react-native/jest-preset': '0.88.2',
  'jest': '^30.5.2',
  '@types/jest': '^30.0.0',
  'eslint-plugin-jest': '^29.17.4',
  'eslint-plugin-playwright': '^2.12.2',
  'eslint-plugin-storybook': '^11.0.3',
  'expo-router': '~58.0.35',
  'expo-constants': '~58.0.16',
  'expo-linking': '~58.0.17',
  'expo-status-bar': '~58.0.6',
  'expo-splash-screen': '~58.0.15',
  'expo-localization': '~58.0.5',
  'react-native-safe-area-context': '~5.11.1',
  'react-native-screens': '~4.31.0',
  'react-native-gesture-handler': '~3.3.0',
  'react-native-reanimated': '4.7.1',
  'react-native-worklets': '0.13.3',
  'react-native-web': '~0.21.4',
  '@react-native-async-storage/async-storage': '2.2.0',
  // A vanilla or Astro scaffold installs no framework, so a hosted one brings its own.
  'react': '^19.3.1',
  'react-dom': '^19.3.1',
  'solid-js': '^2.0.5',
  '@solidjs/web': '^2.0.5',
  // stylelint-config-standard@41 peers on ^18.
  'stylelint': '^18.2.0',
  'stylelint-config-recess-order': '^7.10.2',
  'stylelint-config-standard': '^41.1.0',
  'stylelint-config-tailwindcss': '^1.0.1',
  // A peer of stylelint-config-recess-order that pnpm does not install on its own.
  'stylelint-order': '^9.0.0',
  'svelte': '^5.63.0',
  // Its own template installs the kit and the adapter rather than inheriting them from `sv create`.
  '@sveltejs/kit': '^3.5.2',
  '@sveltejs/adapter-auto': '^10.0.0',
  'svelte-check': '^4.7.9',
  'svelte-eslint-parser': '^1.13.0',
  'tailwindcss': '^4.3.5',
  'test-renderer': '^1.3.3',
  'tsdown': '^0.23.9',
  // Tilde: `typescript-eslint` peers `<6.1.0`, so a caret would admit a compiler the type-aware layer refuses.
  'typescript': '~6.0.3',
  // Answers requests, never ships in a build.
  'msw': '^3.0.10',
  // `URLSearchParams` loses an array; this keeps it.
  'qs': '^6.17.1',
  '@types/qs': '^6.15.1',
  '@solidjs/vite-plugin': '^3.0.1',
  'vitest': '^5.1.2',
  'vue': '^3.5.47',
  'nuxt': '^4.7.1',
  // nuxt 4.7's own peer range.
  'rolldown': '~1.4.0',
  'vue-i18n': '^11.4.27',
  // A Vue application routes, and this target asks no router question.
  'vue-router': '^5.6.1',
  'pinia': '^4.1.0',
  '@vue/devtools-api': '^8.2.1',
  'vue-eslint-parser': '^10.5.1',
  'vue-tsc': '^3.4.1',
  'zod': '^4.6.7',
  '@hookform/resolvers': '^7.0.12',
  '@t3-oss/env-core': '^0.13.11',
  '@t3-oss/env-nextjs': '^0.13.11',
  '@tanstack/angular-form': '^1.33.6',
  '@tanstack/eslint-plugin-router': '^1.163.0',
  '@tanstack/react-form': '^1.33.6',
  '@tanstack/react-router': '^1.171.0',
  '@tanstack/router-cli': '^1.168.2',
  '@tanstack/router-plugin': '^1.170.1',
  '@tanstack/solid-form': '^1.33.6',
  '@tanstack/svelte-form': '^1.33.6',
  '@tanstack/vue-form': '^1.33.6',
  'es-toolkit': '^1.53.2',
  // Exact, and a prerelease: each rc peers one exact `react-native-css`, so a range breaks on the next rc.
  'nativewind': '5.0.0-rc.2',
  'postcss': '^8.5.34',
  'react-hook-form': '^7.93.0',
  'i18next': '^27.2.11',
  'react-i18next': '^18.0.3',
  // Exact, and a prerelease: `nativewind@5.0.0-rc.1` peers this one version.
  'react-native-css': '4.0.0-rc.1',
  // NativeWind 5's documented pin: react-native-css fails to deserialize global.css under 1.32 and 1.33.
  'lightningcss': '1.30.1',
  'react-router': '^8.5.3',
  // Pinned with the router: React Router releases them as one version.
  '@react-router/dev': '^8.5.3',
  '@react-router/node': '^8.5.3',
  '@react-router/serve': '^8.5.3',
  'isbot': '^5.2.5',
  'ts-pattern': '^5.9.2',
  'zustand': '^5.1.0',
};
