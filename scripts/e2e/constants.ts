import { join } from 'node:path';

import { type PackageManager } from '@config/types';

import { type AnswerKey } from '@answers';

export interface MarkupError {
  path: string;
  line: string;
}

const ROOT = join(import.meta.dirname, '../..');

// Wiped at the start of every run; `logs/` is what the workflow uploads.
export const RUN_DIR = join(ROOT, '.e2e');

export const LOGS_DIR = join(RUN_DIR, 'logs');

export const REGISTRY_LOG = join(LOGS_DIR, 'registry.log');

// Below the ports Linux hands to outgoing connections, or one of them, the ping's own included, can hold it first.
export const PORT = 14873;

export const REGISTRY_URL = `http://127.0.0.1:${String(PORT)}/`;

// Run by node: the link in `.bin` is a shell's on Windows.
export const VERDACCIO = join(ROOT, 'node_modules/verdaccio/bin/verdaccio');

// Verdaccio's defaults are 2 fails and 5m: two transient failures refuse every later request for five minutes.
export const REGISTRY_CONFIG = `storage: ${join(RUN_DIR, 'registry')}
uplinks:
  npmjs:
    url: https://registry.npmjs.org/
    max_fails: 30
    fail_timeout: 10s
    timeout: 60s
packages:
  '@linteljs/*':
    access: $all
    publish: $all
  '**':
    access: $all
    proxy: npmjs
log:
  type: stdout
  level: http
`;

// The targets whose first case is one package at the root. Every other case is a monorepo.
export const SINGLE: Record<PackageManager, readonly string[]> = {
  pnpm: ['next', 'expo'],
  npm: ['vite-react', 'typescript'],
  yarn: ['sveltekit'],
  bun: ['nuxt'],
};

// What this script's own launcher sets: a project's scripts would run its manager instead of the case's.
export const LAUNCHER_ENV = /^(?:NODE_ENV$|npm_(?:execpath|node_execpath|config_user_agent|lifecycle_|package_))/;

// Every manager reads the local registry, and may write a lockfile though CI is set.
export const CASE_ENV: Readonly<Record<string, string>> = {
  npm_config_registry: REGISTRY_URL,
  pnpm_config_registry: REGISTRY_URL,
  BUN_CONFIG_REGISTRY: REGISTRY_URL,
  YARN_NPM_REGISTRY_SERVER: REGISTRY_URL,
  YARN_UNSAFE_HTTP_WHITELIST: '127.0.0.1',
  YARN_ENABLE_IMMUTABLE_INSTALLS: 'false',
  COREPACK_ENABLE_DOWNLOAD_PROMPT: '0',
  GIT_AUTHOR_NAME: 'e2e',
  GIT_AUTHOR_EMAIL: 'e2e@example.invalid',
  GIT_COMMITTER_NAME: 'e2e',
  GIT_COMMITTER_EMAIL: 'e2e@example.invalid',
};

export const INSTALL: Record<PackageManager, string[]> = {
  pnpm: [
    'pnpm',
    'install',
    '--no-frozen-lockfile',
  ],
  npm: ['npm', 'install'],
  yarn: ['yarn', 'install'],
  bun: ['bun', 'install'],
};

export const EXPO_DOCTOR: Record<PackageManager, string[]> = {
  pnpm: [
    'pnpm',
    'dlx',
    'expo-doctor',
  ],
  npm: [
    'npx',
    '--yes',
    'expo-doctor',
  ],
  yarn: [
    'yarn',
    'dlx',
    'expo-doctor',
  ],
  bun: ['bunx', 'expo-doctor'],
};

// pnpm's store takes concurrent writers; the other managers' caches do not.
export const CONCURRENCY: Record<PackageManager, number> = {
  pnpm: 2,
  npm: 1,
  yarn: 1,
  bun: 1,
};

export const STEP_TIMEOUT = 900_000;

// Of one verdaccio: some start, listen and never answer, so another takes its place.
export const PING_TIMEOUT = 30_000;

export const REGISTRY_ATTEMPTS = 4;

export const PING_LIMIT = 5000;

export const PING_INTERVAL = 200;

export const MS_PER_SECOND = 1000;

export const SHOWN_LINES = 40;

export const WORKSPACE_NAME = 'shop';

export const PROJECT_NAME = 'web';

// Held at their defaults in the combos, so every other case takes all their values.
export const WIDENED: ReadonlySet<AnswerKey> = new Set<AnswerKey>([
  'languages',
  'agents',
  'plugins',
]);

export const LIBRARY_NAME = '@shop/core';

// How a manager is told to take a package from the workspace; npm does so for any range the package satisfies.
export const LIBRARY_RANGE: Record<PackageManager, string> = {
  pnpm: 'workspace:*',
  npm: '*',
  yarn: 'workspace:*',
  bun: 'workspace:*',
};

// What the app reads the library in, by path: its coverage is held at 100%, so with a suite.
export const LIBRARY_READER: Readonly<Record<string, string>> = {
  'src/lib/utils/welcomeUtils.ts': `import { greeting } from '${LIBRARY_NAME}';

export const welcomeOf = (name: string): string => {
  return greeting(name);
};
`,
  'src/lib/utils/welcomeUtils.test.ts': `import { expect, it } from 'vitest';

import { welcomeOf } from './welcomeUtils';

it('greets by name through the library', () => {
  const welcome = welcomeOf('Ada');

  expect(welcome).toBe('Hello, Ada!');
});
`,
};

export const SEVERAL = [
  '--project',
  PROJECT_NAME,
  '--target',
  'next',
  '--e2e',
  'playwright',
  '--project',
  'mobile',
  '--target',
  'expo',
  '--project',
  LIBRARY_NAME,
  '--target',
  'typescript',
];

export const ADDED_NAME = 'docs';

export const ADDED_TARGET = 'vite-vue';

// By target: a starter page that only its own checker reads, and the line that breaks it.
export const MARKUP_ERRORS: Partial<Record<string, MarkupError>> = {
  'astro': {
    path: 'src/pages/403.astro',
    line: '<p>{missing}</p>\n',
  },
  'angular-cli': {
    path: 'src/app/about/about.html',
    line: '<p>{{ missing }}</p>\n',
  },
};

export const TYPE_ERROR = `export const widthOf = (width: string): number => {
  return width;
};
`;
