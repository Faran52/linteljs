import { type Share } from '@assemble/utils/shareUtils';

export const TSCONFIG = 'tsconfig.json';

// Holds linteljs's own files where the project's config leaves them out, so ESLint finds types for them.
export const TOOLING_TSCONFIG = 'tsconfig.linteljs.json';

// What a build reads in the place of a root config with files of its own, which then serves lint and the editor.
export const BUILD_TSCONFIG = 'tsconfig.build.json';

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

export const TYPED = /\.[cm]?tsx?$/u;

export const NESTED_TSCONFIG = /\/tsconfig\.json$/u;

// What our lint config ignores in every project.
export const UNLINTED = /(?:^|\/)node_modules\/|^(?:\.agents|\.claude|coverage|dist|plugins\/linteljs)\//u;

// A script that builds the configs the root one references, ours among them.
export const BUILDS_REFERENCES = /\btsc\s(?:.*\s)?(?:-b|--build)\b/u;

// The root config, as a build may name it.
export const ROOT_PROJECTS: readonly string[] = [
  '.',
  './',
  TSCONFIG,
];

export const COMMAND_SEPARATOR = /(&&|\|\||[;&|\n])/u;

// Closes every quote it opens, so no separator sat inside one.
export const QUOTED_WHOLE = /^(?:[^"'`\\]|"[^"`\\]*"|'[^']*')*$/u;

export const CHANGES_FOLDER = /(?:^|[\s(])(?:cd|pushd)\s/u;

// Binds otherwise than `&&`, so a chain in its place would run otherwise.
export const OTHER_SEPARATOR = /\|\||[;|\n]|(?<!&)&(?!&)/u;

// A runner before the name of one script.
export const RUNS_SCRIPT = String.raw`(?:npm|pnpm|yarn|bun)\s+(?:(?:run|run-script|-s|--silent)\s+)*|node\s+--run\s+`;

// One that takes several names, or flags that may move it elsewhere.
export const RUNS_SCRIPTS = [
  String.raw`(?:run-s|run-p|npm-run-all2?)\s+(?:.*\s)?`,
  String.raw`(?:npm|pnpm|yarn|bun)\s+(?:(?:run|-\S+)\s+)*`,
].join('|');

// The gate's own that check more than the project's did, and the scripts that must not run it. Our `check` runs the
// build, so a build that runs it never ends.
export const WIDER_GATES: ReadonlyMap<string, RegExp> = new Map([
  ['check', /^(?:pre|post)?build$/u],
  ['typecheck', /^/u],
]);

export const CLEANS = /\s--clean\b/u;

// A build at the project root, its variables and its runner before it.
const PLAIN_BUILD_SOURCE = [
  String.raw`^(?<head>\s*(?:cross-env\s+)?(?:\w+=[\w./:-]*\s+)*`,
  String.raw`(?:(?:npx|bunx|bun|pnpm|yarn)\s+(?:(?:exec|run|x|--bun|--no-install|--yes|-y)\s+)*|npm\s+exec\s+--\s+)?`,
  String.raw`(?:(?:\./)?node_modules/\.bin/)?(?:vue-)?tsc\s+(?:-b|--build))(?<rest>(?:\s.*)?)$`,
].join('');

export const PLAIN_BUILD = new RegExp(PLAIN_BUILD_SOURCE, 'u');

export const BUILD_FLAG = /^(?:--?[a-z]+|true|false)$/iu;

export const BUILD_VALUE = /\s--(?:builders|checkers|generateCpuProfile|generateTrace|locale)\s+[\w./-]+/gu;

// Needs no quotes in a command, and reads as no flag.
export const PLAIN_PATH = /^[\w.@][\w.@/+-]*$/u;

// The globals of these come from a package TypeScript 5 found by itself.
export const GLOBAL_TYPES: readonly string[] = [
  'jasmine',
  'jest',
  'mocha',
];

export const DOM_LIBS: readonly string[] = ['dom', 'dom.iterable'];

// Over the project's own options, which would send our declarations among its build's.
export const TOOLING_OUTPUT: Share = {
  declaration: true,
  declarationDir: null,
  isolatedDeclarations: false,
  outFile: null,
  tsBuildInfoFile: './node_modules/.cache/linteljs/types/tsconfig.linteljs.tsbuildinfo',
};
