// Superseded by @linteljs/eslint-config.
export const SUPERSEDED = [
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

// What typeof answers for a JSON.parse value, null included.
export const JSON_TYPES: ReadonlySet<string> = new Set([
  'boolean',
  'number',
  'object',
  'string',
]);
