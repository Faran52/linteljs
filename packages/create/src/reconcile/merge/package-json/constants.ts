// Whole lint configs with a release npm refuses beside ESLint 10, which some projects list as a dependency.
export const LINT_CONFIGS: readonly string[] = [
  '@nuxt/eslint-config',
  '@nuxtjs/eslint-config',
  '@nuxtjs/eslint-config-typescript',
  '@react-native/eslint-config',
  '@vue/eslint-config-airbnb',
  '@vue/eslint-config-airbnb-with-typescript',
  '@vue/eslint-config-standard',
  '@vue/eslint-config-standard-with-typescript',
  '@vue/eslint-config-typescript',
  'eslint-config-airbnb',
  'eslint-config-airbnb-base',
  'eslint-config-airbnb-typescript',
  'eslint-config-expo',
  'eslint-config-next',
  'eslint-config-preact',
  'eslint-config-react-app',
  'eslint-config-standard',
  'eslint-config-standard-with-typescript',
];

// Superseded by @linteljs/eslint-config.
export const SUPERSEDED: readonly string[] = [
  ...LINT_CONFIGS,
  'prettier',
  'eslint-config-prettier',
  'eslint-plugin-prettier',
  '@eslint/js',
  'globals',
  'typescript-eslint',
  'eslint-plugin-react-refresh',
  'oxlint',
  // The devtools plugin is only called from the replaced vite.config.ts; jsdom is not the chosen environment.
  'vite-plugin-vue-devtools',
  'jsdom',
];

// The project's own value wins where it has one.
export const KEPT: readonly string[] = [
  'name',
  'version',
  'types',
  'exports',
  'files',
];

// The project's entries survive beside the Tree's.
export const SPREAD: readonly string[] = [
  'dependencies',
  'devDependencies',
  'devEngines',
  'scripts',
  'overrides',
  'resolutions',
  'allowScripts',
];

// Joined at every depth: the workspace globs, with Bun's catalog inside, and the packages Bun lets build.
export const UNITED: readonly string[] = [
  'workspaces',
  'trustedDependencies',
];
