// Whole lint configs with a release npm refuses beside ESLint 10, which some projects list as a dependency.
const LINT_CONFIGS: readonly string[] = [
  '@nuxt/eslint-config',
  '@nuxtjs/eslint-config',
  '@nuxtjs/eslint-config-typescript',
  '@react-native/eslint-config',
  '@remix-run/eslint-config',
  '@rushstack/eslint-config',
  '@vue/eslint-config-airbnb',
  '@vue/eslint-config-airbnb-with-typescript',
  '@vue/eslint-config-standard',
  '@vue/eslint-config-standard-with-typescript',
  '@vue/eslint-config-typescript',
  'eslint-config-airbnb',
  'eslint-config-airbnb-base',
  'eslint-config-airbnb-typescript',
  'eslint-config-airbnb-typescript-prettier',
  'eslint-config-canonical',
  'eslint-config-expo',
  'eslint-config-hardcore',
  'eslint-config-next',
  'eslint-config-preact',
  'eslint-config-react-app',
  'eslint-config-semistandard',
  'eslint-config-standard',
  'eslint-config-standard-jsx',
  'eslint-config-standard-react',
  'eslint-config-standard-with-typescript',
  'eslint-config-wesbos',
];

// `@linteljs/eslint-config` brings each of these itself.
const LINT_BROUGHT: readonly string[] = [
  'eslint-plugin-import-x',
  'eslint-plugin-sonarjs',
  'eslint-plugin-unused-imports',
];

// It brings these too, and a project that writes its own rules imports them.
export const LINT_SCOPES: readonly string[] = ['@angular-eslint/', '@typescript-eslint/'];

// None of these has a current release that takes ESLint 10.
const LINT_PLUGINS: readonly string[] = [
  '@rushstack/eslint-plugin',
  '@shopify/eslint-plugin',
  'eslint-plugin-deprecation',
  'eslint-plugin-etc',
  'eslint-plugin-flowtype',
  'eslint-plugin-ft-flow',
  'eslint-plugin-import',
  'eslint-plugin-jsx-a11y',
  'eslint-plugin-react',
  'eslint-plugin-react-native',
  'eslint-plugin-react-native-a11y',
  'eslint-plugin-rxjs',
  'eslint-plugin-rxjs-angular',
  'eslint-plugin-typescript-sort-keys',
  'eslint-plugin-vitest',
];

// Read by the old lint config alone.
export const LINT_ONLY: readonly string[] = [
  ...LINT_BROUGHT,
  ...LINT_CONFIGS,
  ...LINT_PLUGINS,
];

// Superseded by @linteljs/eslint-config.
export const SUPERSEDED: readonly string[] = [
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
