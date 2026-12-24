import { type Share } from '@assemble/utils/shareUtils';

export const TSCONFIG = 'tsconfig.json';

// Holds linteljs's own files where the project's config leaves them out, so ESLint finds types for them.
export const TOOLING_TSCONFIG = 'tsconfig.linteljs.json';

// What only checks. Every other option decides what a project builds or resolves, so its own config keeps it.
export const STRICTNESS: readonly string[] = [
  'strict',
  'noUncheckedIndexedAccess',
  'exactOptionalPropertyTypes',
  'noImplicitOverride',
  'noFallthroughCasesInSwitch',
  'allowUnreachableCode',
  'allowUnusedLabels',
  'erasableSyntaxOnly',
  'forceConsistentCasingInFileNames',
];

// Ours that a config of scripts and build configs has no use for.
export const STARTER_OPTIONS: readonly string[] = [
  'importHelpers',
  'jsx',
  'jsxImportSource',
  'noEmit',
  'paths',
  'plugins',
];

// A config with files of its own may only reference one that emits, so the declarations go to a cache.
export const EMITTING_OPTIONS: Share = {
  composite: true,
  emitDeclarationOnly: true,
  outDir: './node_modules/.cache/linteljs/types',
};

// Marks a config as adapted to the project, wherever it sits.
export const SOURCE = 'reconcile/run/tsconfig';

export const LINT_CONFIG = 'eslint.config.ts';

export const PLUGIN_FOLDER = 'plugins/linteljs';

export const PLUGIN_FILE = `${PLUGIN_FOLDER}/hooks/register.tsx`;

// A file our aliases would serve.
export const SOURCE_FILE = 'src/index.ts';

export const ROOT_CONFIGS: readonly string[] = ['*.config.ts', '*.config.mts'];

export const CONFIG_DIR = /^\$\{configDir\}\//u;

export const GLOB = /\*\*\/|\*|\?|[\\^$+.()|[\]{}]/gu;

export const SEGMENTS: ReadonlyMap<string, string> = new Map([
  ['**/', '(?:[^/]+/)*'],
  ['*', '[^/]*'],
  ['?', '[^/]'],
]);
