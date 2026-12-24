// `create` replaces this file but keeps your `PROJECT_BANNED` and `PROJECT_SKIPPED` lists. Where a list reads a name
// only your copy declares, it asks first and keeps your copy as a `.bak`. `sync` never writes this file.
import { argv, exit } from 'node:process';

import {
  type BannedPattern,
  BASE_SKIPPED,
  checkBanned,
  FLOORS,
  type TypeSafety,
} from './utils/bannedPatternsUtils.ts';

// Which floor this project runs. `@linteljs/create` writes this line from the `typeSafety` answer.
const TYPE_SAFETY: TypeSafety = 'strict';

// What a directory argument is searched for: every target's, so one copy serves every project.
const SCANNED_EXTENSIONS: string[] = [
  '.ts',
  '.tsx',
  '.vue',
  '.svelte',
];

const PROJECT_BANNED: BannedPattern[] = [];

const PROJECT_SKIPPED: string[] = [];

const code = checkBanned(argv.slice(2), {
  patterns: [...FLOORS[TYPE_SAFETY], ...PROJECT_BANNED],
  skipped: [...BASE_SKIPPED, ...PROJECT_SKIPPED],
  extensions: SCANNED_EXTENSIONS,
});

exit(code);
