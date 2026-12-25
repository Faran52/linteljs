import { join } from 'node:path';

import { type PackageManager } from '@config/types';

import { type AnswerKey } from '@answers';

const ROOT = join(import.meta.dirname, '../..');

// Wiped at the start of every run; `logs/` is what the workflow uploads.
export const RUN_DIR = join(ROOT, '.e2e');

export const LOGS_DIR = join(RUN_DIR, 'logs');

export const REGISTRY_LOG = join(LOGS_DIR, 'registry.log');

// Below the ports Linux hands to outgoing connections, or one of them, the ping's own included, can hold it first.
export const PORT = 14873;

export const REGISTRY_URL = `http://127.0.0.1:${String(PORT)}/`;

export const VERDACCIO = join(ROOT, 'node_modules/.bin/verdaccio');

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

// What `create --existing` says to run where pnpm refuses a lockfile over a release under two days old.
export const LOCKFILE_CLEAN: readonly string[] = [
  'pnpm',
  'clean',
  '--lockfile',
];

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

export const MONOREPO = [
  '--project',
  'web',
  '--target',
  'next',
  '--e2e',
  'playwright',
  '--project',
  'mobile',
  '--target',
  'expo',
  '--project',
  'core',
  '--target',
  'typescript',
];

export const ADDED_NAME = 'docs';

export const ADDED_TARGET = 'vite-vue';

// What each of `existing-project/` is.
export const EXISTING_TARGET = 'vite-react';
