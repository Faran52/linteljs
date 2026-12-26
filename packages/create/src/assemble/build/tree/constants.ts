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

// Each project's own config, whose script glob the target may widen.
export const LINT_STAGED_PATH = 'lint-staged.config.js';

// The package manager folder's workflow, which runs on the major of the Node that made the project.
export const CI_WORKFLOW_PATH = '.github/workflows/ci.yml';

// The Expo shell's app config, which declares the chosen languages to each system.
export const EXPO_CONFIG_PATH = 'app.config.ts';

// `root/` is written at the workspace root, `project/` into each project's dir.
export const WORKSPACE_ROOT = 'workspace';

// The managers whose workspace pins every dependency once, in the workspace catalog.
export const CATALOG_MANAGERS: readonly PackageManager[] = [
  'pnpm',
  'bun',
];

export const WORKSPACE_GLOBS = [
  'apps/*',
  'packages/*',
];

// Caret ranges; an entry this workspace also installs must be at least its `catalog:` version.
export const VERSIONS: Record<string, string> = {
  // Angular's only route onto vitest.
  '@analogjs/vite-plugin-angular': '^3.2.1',
  '@astrojs/check': '^0.9.12',
  '@astrojs/node': '^11.2.2',
  '@astrojs/react': '^7.1.11',
  '@astrojs/solid-js': '^8.0.1',
  '@astrojs/svelte': '^9.1.7',
  '@astrojs/vue': '^7.1.7',
  'vite': '^8.4.5',
  // The major babel-preset-expo peers on; `latest` is 8.
  '@babel/runtime': '^7.29.20',
  '@commitlint/cli': '^21.3.0',
  '@commitlint/config-conventional': '^21.3.0',
  '@crxjs/vite-plugin': '^3.0.0',
  '@eslint-react/eslint-plugin': '^5.30.10',
  '@html-eslint/eslint-plugin': '^0.70.0',
  '@html-eslint/parser': '^0.70.0',
  '@inlang/paraglide-js': '^3.5.1',
  '@inlang/plugin-message-format': '^4.6.4',
  // No `zone.js`: signals and `provideBrowserGlobalErrorListeners` are zoneless, the default since Angular 21.
  '@angular/common': '^22.3.4',
  '@angular/compiler': '^22.3.4',
  '@angular/core': '^22.3.4',
  '@angular/forms': '^22.3.4',
  '@angular/platform-browser': '^22.3.4',
  '@angular/router': '^22.3.4',
  // Moves with `@analogjs/vite-plugin-angular`, which reads its internals.
  '@angular/build': '~22.3.2',
  // Floored at the build's minor: a lower cli brings a second devkit, with another chokidar peer.
  '@angular/cli': '^22.3.2',
  '@angular/compiler-cli': '^22.3.4',
  // Pinned under the oxc wasm binding `@angular/build` installs, which ships alphas its own wasm runtime refuses.
  // That runtime, 1.2, peers no emnapi 2 above beta.3.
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
  '@reduxjs/toolkit': '^2.17.0',
  'react-redux': '^9.3.2',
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
  '@sveltejs/vite-plugin-svelte': '^7.4.0',
  // The PostCSS half, for a target with no vite.config.ts.
  '@tailwindcss/postcss': '^4.3.5',
  '@tailwindcss/vite': '^4.3.5',
  '@tanstack/angular-query': '^5.108.9',
  '@tanstack/eslint-plugin-query': '^5.108.9',
  '@tanstack/react-query': '^5.108.9',
  // Exact, and a prerelease: the first release that peers Solid 2.
  '@tanstack/solid-query': '6.0.0-rc.7',
  '@tanstack/svelte-query': '^6.4.12',
  '@tanstack/vue-query': '^5.108.9',
  // An unbundled peer of the React binding; inherited, pnpm leaves the first render() unresolved.
  '@testing-library/dom': '^10.4.2',
  '@testing-library/react': '^16.3.3',
  '@testing-library/react-native': '^14.1.1',
  '@testing-library/svelte': '^5.4.2',
  '@types/chrome': '^0.3.10',
  '@types/firefox-webext-browser': '^143.0.1',
  '@types/node': '^26.6.12',
  '@types/react': '^19.3.4',
  '@types/react-dom': '^19.3.0',
  '@vitejs/plugin-react': '^6.4.0',
  // `@astrojs/react` peers `<0.157.0`.
  'oxc-transform-react': '~0.156.0',
  '@vitest/coverage-v8': '^5.1.2',
  '@vitest/eslint-plugin': '^1.6.28',
  '@vue/test-utils': '^2.6.0',
  '@nuxt/test-utils': '^4.5.0',
  'angular-eslint': '^22.9.0',
  'astro': '^7.5.3',
  'astro-eslint-parser': '^3.2.0',
  'eslint': '^10.17.0',
  // Not `eslint-config-next`, which bundles plugins the layers already cover.
  '@next/eslint-plugin-next': '^16.5.3',
  // `utils/packageJsonUtils.test.ts` fails the moment the sibling package diverges.
  '@linteljs/eslint-config': '^2.0.0',
  'eslint-plugin-react-hooks': '^7.1.1',
  'eslint-plugin-astro': '^3.2.3',
  'eslint-plugin-jsx-a11y-x': '^0.2.1',
  'eslint-plugin-better-tailwindcss': '^4.12.0',
  '@stylexjs/eslint-plugin': '^0.19.2',
  'eslint-plugin-solid': '^0.20.1',
  'eslint-plugin-svelte': '^3.24.1',
  '@vitejs/plugin-vue': '^6.1.2',
  'eslint-plugin-vue': '^10.14.0',
  'eslint-plugin-vuejs-accessibility': '^2.6.3',
  'happy-dom': '^21.0.4',
  'husky': '^9.1.7',
  'jiti': '^2.7.0',
  'lint-staged': '^17.7.1',
  'postcss-html': '^2.0.1',
  'next': '^16.5.3',
  'next-intl': '^4.17.5',
  // At exactly what the SDK's own template pins, which `expo-doctor` checks. docs/DESIGN.md has why.
  'expo': '~58.1.5',
  'react-native': '0.88.2',
  // react-native's cli plugin peers its own release exactly and worklets peers `*`; declared, both resolve to it.
  '@react-native/metro-config': '0.88.2',
  // What the SDK's `bundledNativeModules` pins; its `@react-native/jest-preset` peer is the react-native release.
  'jest-expo': '~58.0.18',
  '@react-native/jest-preset': '0.88.2',
  'jest': '^30.5.2',
  '@types/jest': '^30.0.0',
  'eslint-plugin-jest': '^29.18.3',
  '@playwright/test': '^1.66.1',
  'eslint-plugin-playwright': '^2.12.3',
  'eslint-plugin-storybook': '^11.1.0',
  'expo-router': '~58.1.2',
  'expo-constants': '~58.0.16',
  'expo-linking': '~58.0.18',
  'expo-status-bar': '~58.0.6',
  'expo-splash-screen': '~58.0.16',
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
  'solid-js': '^2.0.6',
  '@solidjs/web': '^2.0.6',
  // stylelint-config-standard@41 peers on ^18.
  'stylelint': '^18.3.0',
  'stylelint-config-recess-order': '^7.10.2',
  'stylelint-config-standard': '^41.1.0',
  'stylelint-config-tailwindcss': '^1.0.1',
  // A peer of stylelint-config-recess-order that pnpm does not install on its own.
  'stylelint-order': '^9.0.0',
  'svelte': '^5.63.0',
  // Its own template installs the kit and the adapter rather than inheriting them from `sv create`.
  '@sveltejs/kit': '^3.7.0',
  '@sveltejs/adapter-auto': '^10.0.0',
  'svelte-check': '^4.8.2',
  'svelte-eslint-parser': '^1.13.0',
  'tailwindcss': '^4.3.5',
  'test-renderer': '^1.3.4',
  'tsdown': '^0.23.12',
  // Tilde: `typescript-eslint` peers `<6.1.0`, so a caret would admit a compiler the type-aware layer refuses.
  'typescript': '~6.0.3',
  // Answers requests, never ships in a build.
  'msw': '^3.0.13',
  // `URLSearchParams` loses an array; this keeps it.
  'qs': '^6.17.2',
  '@types/qs': '^6.15.1',
  '@solidjs/vite-plugin': '^3.0.1',
  'vitest': '^5.1.2',
  'vue': '^3.5.48',
  'nuxt': '^4.7.1',
  // The line vite 8.4 depends on, inside nuxt's `^1.1.5` peer.
  'rolldown': '~1.5.1',
  'vue-i18n': '^11.5.3',
  // A Vue application routes, and this target asks no router question.
  'vue-router': '^5.7.6',
  'pinia': '^4.1.1',
  '@pinia/nuxt': '^1.0.4',
  '@vue/devtools-api': '^8.2.1',
  'vue-eslint-parser': '^10.5.1',
  'vue-tsc': '^3.4.4',
  'zod': '^4.6.7',
  '@hookform/resolvers': '^7.0.26',
  '@t3-oss/env-core': '^0.13.11',
  '@t3-oss/env-nextjs': '^0.13.11',
  '@tanstack/angular-form': '^1.33.6',
  '@tanstack/eslint-plugin-router': '^1.163.1',
  '@tanstack/react-form': '^1.33.6',
  '@tanstack/react-router': '^1.172.1',
  '@tanstack/router-cli': '^1.168.4',
  '@tanstack/router-plugin': '^1.170.3',
  '@tanstack/solid-form': '^1.33.6',
  '@tanstack/svelte-form': '^1.33.6',
  '@tanstack/vue-form': '^1.33.6',
  'es-toolkit': '^1.54.0',
  // Exact, and a prerelease: each rc peers one exact `react-native-css`, so a range breaks on the next rc.
  'nativewind': '5.0.0-rc.2',
  'postcss': '^8.5.35',
  'react-hook-form': '^7.94.0',
  'i18next': '^27.2.16',
  'react-i18next': '^18.0.4',
  // Exact, and a prerelease: `nativewind@5.0.0-rc.2` peers this one version.
  'react-native-css': '4.0.0-rc.1',
  // NativeWind 5's documented pin: react-native-css fails to deserialize global.css under 1.32 and 1.33.
  'lightningcss': '1.30.1',
  'react-router': '^8.5.5',
  // Pinned with the router: React Router releases them as one version.
  '@react-router/dev': '^8.5.5',
  '@react-router/node': '^8.5.5',
  '@react-router/serve': '^8.5.5',
  'isbot': '^5.2.6',
  'ts-pattern': '^5.9.2',
  'zustand': '^5.1.1',
};
