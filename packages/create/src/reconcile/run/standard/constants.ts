import { type AnswerKey } from '@config/vocabulary';

// A package that runs with one release of another, so it goes in at that one's where the project keeps its own.
export interface Release {
  readonly lead: string;
  // The first release of the lead it has one for.
  readonly since?: string;
  // Shares the major alone, and counts its own minors.
  readonly isMajorAlone?: boolean;
  // False where an older lead runs without it.
  readonly isNeededBefore?: boolean;
}

export const MANIFEST = 'package.json';

export const LINT_CONFIG = 'eslint.config.ts';

export const SETUP = '__mocks__/setupTests.*';

// For the build script alone, where the project has none of its own.
export const PACK_CONFIG = 'tsdown.config.ts';

// What describes the starter's own source, or how it is published.
export const STARTER_FIELDS: readonly string[] = [
  'exports',
  'files',
  'imports',
  'main',
  'private',
  'type',
  'types',
  'version',
];

// The first whose bare `husky` installs the hooks, and whose `husky install` is deprecated.
export const HUSKY_FLOOR = '9.0';

// No project leaves create on an older TypeScript, whatever its user answers.
export const TYPESCRIPT_FLOOR = '6.0';

// The first published release typescript-eslint refuses. It refuses 6.1 too, but nothing installs one.
export const TYPESCRIPT_REFUSED = '7.0';

// Alone or behind a guard, as in `is-ci || husky install`.
export const HUSKY_INSTALL = /^[^;&]*\bhusky install\b[^;&]*$/u;

// Run on install, so the project's own command there runs after ours.
export const INSTALL_SCRIPTS: readonly string[] = ['prepare', 'postinstall'];

const REACT_TYPES: Release = {
  lead: 'react',
  isMajorAlone: true,
};

const EXPO: Release = {
  lead: 'expo',
  isMajorAlone: true,
};

const REACT_NATIVE: Release = {
  lead: 'react-native',
  since: '0.85.0',
  isNeededBefore: false,
};

const ANGULAR: Release = { lead: '@angular/core' };

const ANGULAR_BUILD: Release = {
  lead: '@angular/core',
  since: '18.0.0',
  isMajorAlone: true,
};

const REACT_ROUTER: Release = {
  lead: 'react-router',
  since: '7.0.0',
};

export const RELEASED_WITH: ReadonlyMap<string, Release> = new Map([
  ['@angular/build', ANGULAR_BUILD],
  ['@angular/cli', ANGULAR_BUILD],
  ['@angular/common', ANGULAR],
  ['@angular/compiler', ANGULAR],
  ['@angular/compiler-cli', ANGULAR],
  ['@angular/forms', ANGULAR],
  ['@angular/platform-browser', ANGULAR],
  ['@angular/router', ANGULAR],
  ['@ngrx/signals', ANGULAR_BUILD],
  ['@react-native/jest-preset', REACT_NATIVE],
  ['@react-router/dev', REACT_ROUTER],
  ['@react-router/node', REACT_ROUTER],
  ['@react-router/serve', REACT_ROUTER],
  ['@types/react', REACT_TYPES],
  ['@types/react-dom', REACT_TYPES],
  ['@vitest/coverage-v8', { lead: 'vitest' }],
  ['jest-expo', EXPO],
  ['react-dom', { lead: 'react' }],
]);

// The answers whose value brings packages of its own.
export const NAMED_ANSWERS: readonly AnswerKey[] = [
  'data',
  'e2e',
  'form',
  'hostedFramework',
  'libraries',
  'mocking',
  'router',
  'store',
  'stories',
  'styling',
  'testing',
];

// The scripts the standard runs by name; any other the project has is its own.
export const GATE_SCRIPT = /^(?:check|lint(?::.+)?|test:coverage|typecheck)$/u;
