import { type Catalog } from '@choices/read/catalog/catalogReader';

// The target is offered on every shell, so asking it reads no shell's catalog.
export const NO_SHELL: Catalog = {
  values: {},
  languages: [],
  defaults: {},
};

export const ADD_REFUSAL = '--add arrives with the monorepo add slice';

export const PROJECT_REFUSAL = '--project arrives with the monorepo add slice';

export const NOTHING_ANSWERED = 'Nothing was written: answer every question, or pass --yes to accept the defaults.';
