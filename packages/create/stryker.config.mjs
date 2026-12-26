// `.mjs` for the reason `packages/eslint-plugin/stryker.config.mjs` records.
import {
  linkedTempDir,
  STRYKER_BASE,
  strykerPart,
} from '../../stryker.parts.mjs';

// A cold run outlasts a hosted runner's six hours.
const PARTS = {
  'terminal-answers': ['src/{terminal,answers}/**/*.ts'],
  'config-utils-rings': ['src/{config/**/*,utils/**/*,rings}.ts'],
  'reconcile-run': ['src/reconcile/run/**/*.ts'],
  'reconcile': ['src/reconcile/**/*.ts'],
  'assemble': ['src/assemble/**/*.ts'],
  'rest': ['src/**/*.ts'],
  'templates': ['templates/project/**/utils/*.ts'],
};
const {
  globs,
  excluded,
  incrementalFile,
} = strykerPart(PARTS, ['src/**/*.ts', 'templates/project/**/utils/*.ts']);

const config = {
  ...STRYKER_BASE,
  // Suites read `../../package.json` off their own path, and both siblings.
  tempDirName: linkedTempDir(['eslint-config', 'eslint-plugin']),
  // Stryker prefixes an `extends` with `../..`; naming no file keeps `../../tsconfig.json` as written.
  tsconfigFile: 'none',
  // Its `@ts-nocheck` header breaks the band's byte-equal copy, and vitest never typechecks a mutant anyway.
  disableTypeChecks: false,
  // The runner defaults to threads, where the cli suite's `process.chdir` throws.
  vitest: {
    ...STRYKER_BASE.vitest,
    pool: 'forks',
  },

  // Locally every covering test runs, so a test that only repeats another's shows; CI bails to stay in hours.
  coverageAnalysis: 'perTest',
  disableBail: !process.env.CI,

  // `src` is 7833 mutants and the template utils 2205; `--mutate` narrows a run.
  mutate: [
    ...globs,
    '!src/**/*.test.ts',
    '!src/**/types.ts',
    '!templates/**/*.test.ts',
    ...excluded,
  ],

  // `break` stops a collapsed run; the audit's summary step fails on any one mutant not killed.
  thresholds: {
    high: 100,
    low: 99,
    break: 95,
  },

  // Suites spawn git and node, which a loaded machine slows past the default. A static mutant in `config/constants.ts`
  // reruns the whole suite: at 30s CI timed out 16 that a local run kills in 7s.
  timeoutMS: 120000,
  // Measured on ten cores: six is as fast as nine, and nine turned kills into timeouts.
  concurrency: 6,

  incrementalFile,
};

export default config;
