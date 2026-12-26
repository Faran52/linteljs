export const PNPM_SETTINGS = 'pnpm-workspace.yaml';

export const RELEASE_AGE_ADDED = `${PNPM_SETTINGS} now has pnpm install only releases that are two days old. If pnpm `
  + 'refuses pnpm-lock.yaml over a newer one, run `pnpm purge --lockfile`, which deletes the lockfile and '
  + 'node_modules, and install again, or wait until that release is two days old.';
