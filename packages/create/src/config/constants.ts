import { type PackageManager } from './types';

// Refused below rather than installed, so a downstream tool does not fail three stages later.
export const MANAGER_FLOORS: Record<PackageManager, string> = {
  pnpm: '10.26.0',
  npm: '9.6.5',
  yarn: '4.0.0',
  bun: '1.4.0',
};

// 22.18.0 is the first 22.x release that strips types by default, which the shipped scripts and hooks need.
// Of the project alone: every Node in `CREATE_NODE_RANGE` also runs the project it writes.
export const NODE_FLOOR = '22.18.0';

// `engines.node`, which `@inquirer/prompts` sets.
export const CREATE_NODE_RANGE = '^22.22.2 || ^24.15.0 || >=26';

export const MAX_PROJECTS = 20;

export const RUN_PREFIX: Record<PackageManager, string> = {
  pnpm: 'pnpm',
  npm: 'npm run',
  yarn: 'yarn',
  bun: 'bun run',
};
