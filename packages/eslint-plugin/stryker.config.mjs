// `.mjs`: Stryker 10's config lookup carries no `.ts`, so a `stryker.config.ts` is silently not found.
import {
  linkedTempDir,
  STRYKER_BASE,
  strykerPart,
} from '../../stryker.parts.mjs';

const MUTATED = [
  'src/rules/**/*.ts',
  'src/utils/**/*.ts',
  'src/plugin.ts',
];

const PARTS = {
  'rules-a': ['src/rules/{prefer-arrow-functions,react-no-global-namespace,interface-order}/**/*.ts'],
  'rules-b': ['src/rules/chain-call-newline/**/*.ts', 'src/utils/**/*.ts'],
  'rules-c': [
    'src/rules/{member-newline,comment-delimiter,specifier-newline}/**/*.ts',
    'src/rules/{native-valid-accessibility-role,native-valid-accessibility-actions}/**/*.ts',
  ],
  'rules-d': ['src/rules/{prefer-alias,name-before-use}/**/*.ts'],
  'rules-e': [
    'src/rules/{prefer-destructured-props,prefer-async-await,union-newline,no-eslint-disable}/**/*.ts',
  ],
  'rest': MUTATED,
};
const {
  globs,
  excluded,
  incrementalFile,
} = strykerPart(PARTS, MUTATED);

const config = {
  ...STRYKER_BASE,
  // Two below the root, where `vitest.config.ts` finds `../../vitest.setup.ts`.
  tempDirName: linkedTempDir([]),
  // Stryker prefixes an `extends` with `../..`; naming no file keeps `../../tsconfig.base.json` as written.
  tsconfigFile: 'none',
  // `all`: a rule is built at module load, so per-test attribution scores caught mutants as survivors.
  coverageAnalysis: 'all',

  mutate: [
    ...globs,
    '!src/**/*.test.ts',
    '!src/rules/registry.ts',
    ...excluded,
  ],

  // `break` fails the command; `high`/`low` only colour the report.
  thresholds: {
    high: 100,
    low: 95,
    break: 90,
  },

  // A mutant that makes a rule loop forever would otherwise hang the run.
  timeoutMS: 20000,
  concurrency: 4,

  incrementalFile,
};

export default config;
