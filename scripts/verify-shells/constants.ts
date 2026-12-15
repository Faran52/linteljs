import { type PackageManager } from '@config/types';

import { type Finding } from '../../packages/create/src/verify/constants.ts';

// One distinct finding of a target, with how many distinct selections show it.
export interface Gap extends Finding {
  selections: number;
  readonly examples: string[][];
}

export const BLOCKING = false;

export const REPORT_DIR = 'node_modules/.cache/linteljs-verify';

export const PROJECT_NAME = 'verify-shells';

// Details shown per check; the rest are in the target's report.
export const SHOWN_DETAILS = 3;

// Folder lists kept per finding in the report.
export const EXAMPLES = 3;

// Each takes one answer set per layout beside the host's manager, at its floor version.
export const OTHER_MANAGERS: PackageManager[] = [
  'npm',
  'yarn',
  'bun',
];
