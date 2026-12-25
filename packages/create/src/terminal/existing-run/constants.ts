export const EXISTING_MONOREPO = '--existing runs in a single repo, and linteljs.config.json here records a monorepo: '
  + 'sync updates it, and --add writes one more project.';

export const EXISTING_NEEDS_TARGET = '--existing never guesses a framework: name yours with --target.';

export const EXISTING_WORKSPACE = '--existing runs in a single repo, and the package.json or pnpm-workspace.yaml here '
  + 'lists workspace packages: run it in one that stands alone.';

// What an app is written in. A new major of one may ask for changes to the app's own code.
export const FRAMEWORKS: readonly string[] = [
  '@angular/core',
  '@sveltejs/kit',
  'astro',
  'expo',
  'next',
  'nuxt',
  'react',
  'react-native',
  'react-router',
  'solid-js',
  'svelte',
  'vue',
];

export const PNPM_SETTINGS = 'pnpm-workspace.yaml';

export const RELEASE_AGE_ADDED = `${PNPM_SETTINGS} now has pnpm install only releases that are two days old. If pnpm `
  + 'refuses pnpm-lock.yaml over a newer one, run `pnpm clean --lockfile`, which deletes the lockfile and '
  + 'node_modules, and install again, or wait until that release is two days old.';

export const LINT_CONFIG_FILE = /(?:^|\/)(?:eslint\.config|\.eslintrc)\.[^/]+$/u;

export const IMPORTED = /\b(?:from|import|require|resolve)[\s(]*["'](?<text>[^"'\n]+)["']/gu;

export const HUSKY_HOOK = /^\.husky\/[^/]+$/u;

export const HUSKY_SOURCING = /^(?:\.|source) .*husky\.sh/mu;

export const OLD_LINT_CONFIG = /(?:^|\/)\.eslintrc(?:\.\w+)?$/u;

export const PLAYWRIGHT_CONFIG = 'playwright.config.ts';

export const PLAYWRIGHT_SPEC = /^e2e\/.*\.e2e\.ts$/u;

export const SERVER_SCRIPT = /node --run (?<script>[\w:-]+)/gu;

export const SERVED_PORT = /localhost:(?<port>\d+)/u;

export const SCRIPT_PORT = /(?:--port|-p|\bPORT)[= ](?<port>\d+)/u;

export const PLAYWRIGHT_NO_SPEC = `${PLAYWRIGHT_CONFIG} runs the specs in e2e/ whose name ends in .e2e.ts, and there `
  + 'is none: add one, such as e2e/home.e2e.ts. The e2e script fails until then.';

export const ANOTHER_PORT = `${PLAYWRIGHT_CONFIG} opens another: change its BASE_URL line.`;

export const STOPPED = 'linteljs needs a newer major version of the framework your app is written in, and your code '
  + 'may have to change for it. Nothing was written.';

export const UPGRADING = 'Upgrade it first with its own upgrade guide and run this again, or run create --existing '
  + 'without --yes in a terminal and answer Yes, which changes the version numbers and not your code.';

export const TYPESCRIPT = 'typescript';

export const KEEPING = 'No keeps yours.';

export const STOPPING = 'linteljs requires TypeScript 6, which needs a newer major version of your framework here, so '
  + 'No stops the run and writes nothing.';

export const EITHER_WAY = 'linteljs requires TypeScript 6, so these move whichever you answer:';
