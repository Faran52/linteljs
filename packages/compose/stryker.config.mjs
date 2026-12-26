// `.mjs` for the reason `packages/eslint-plugin/stryker.config.mjs` records.
import {
  linkedTempDir,
  STRYKER_BASE,
  strykerPart,
} from '../../stryker.parts.mjs';

// Split by lines of source, about 1,500 each, until a cold run measures them.
const PARTS = {
  'utils-a': ['src/utils/{effectUtils,elementUtils}.ts'],
  'utils-b': ['src/utils/{statementUtils,sourceUtils}.ts'],
  'utils-c': ['src/utils/{callUtils,simplifyUtils,bindingUtils}.ts'],
  'shipped': ['src/shipped/**/*.ts'],
  'rest': ['src/**/*.ts'],
};
const {
  globs,
  excluded,
  incrementalFile,
} = strykerPart(PARTS, ['src/**/*.ts']);

const config = {
  ...STRYKER_BASE,
  // The suites read `create`'s templates and `eslint-config`'s import groups by relative path.
  tempDirName: linkedTempDir(['create', 'eslint-config']),
  // Stryker prefixes an `extends` with `../..`; naming no file keeps `../../tsconfig.json` as written.
  tsconfigFile: 'none',
  // The runner defaults to threads; this suite runs on vitest's forks.
  vitest: {
    ...STRYKER_BASE.vitest,
    pool: 'forks',
  },

  coverageAnalysis: 'perTest',
  disableBail: !process.env.CI,

  mutate: [
    ...globs,
    '!src/**/*.test.ts',
    ...excluded,
  ],

  // `break` stops a collapsed run; the audit's summary step fails on any one mutant not killed.
  thresholds: {
    high: 100,
    low: 99,
    break: 99,
  },

  // A static mutant in `constants.ts` reruns every suite, the shipped compositions among them.
  timeoutMS: 120000,
  concurrency: 6,

  incrementalFile,
};

export default config;
