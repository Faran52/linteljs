import { type AnswerKey } from '@config/vocabulary';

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

// Run on install, so the project's own command there runs after ours.
export const INSTALL_SCRIPTS: readonly string[] = ['prepare', 'postinstall'];

// Runs with the one version of the package beside it, so it takes that one's range where the project keeps its own.
export const RELEASED_WITH: ReadonlyMap<string, string> = new Map([['@vitest/coverage-v8', 'vitest']]);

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
