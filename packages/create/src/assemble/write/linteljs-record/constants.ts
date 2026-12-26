import { type PackageManager } from '@config/types';

export const RECORD_FILE = 'linteljs.ts';

export const RECORD_HEADER = '// Written once by linteljs, and yours to edit: the starter pages read it.';

export const SYNC_COMMAND: Record<PackageManager, string> = {
  pnpm: 'pnpm dlx @linteljs/create sync',
  npm: 'npx @linteljs/create sync',
  yarn: 'yarn dlx @linteljs/create sync',
  bun: 'bunx @linteljs/create sync',
};

// Where a framework's package is not named for it, for the Version page's stack row.
export const FRAMEWORK_PACKAGES: Readonly<Record<string, string>> = {
  solid: 'solid-js',
  angular: '@angular/core',
};

// A long command breaks at its spaces into joined literals, inside the base layer's 120 columns.
export const RUNS_WIDTH = 100;

// The widest piece line, `    + '` and `';` around it, stays inside the 120 columns.
export const NAME_PIECE = /.{1,110}/gu;
