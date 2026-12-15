import { type Catalog } from '@choices/read/catalog/catalogReader';

// The target is offered on every shell, so asking it reads no shell's catalog.
export const NO_SHELL: Catalog = {
  values: {},
  languages: [],
  defaults: {},
};

export const ADD_REFUSAL = '--add arrives with the monorepo add slice';

export const NO_TERMINAL_CONFLICT = 'Nothing was written. Pass --yes to replace them, each kept as a backup.';
