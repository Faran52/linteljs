import { type Catalog } from '@choices/read/catalog/catalogReader';

// The target and the workspace answers are offered on every shell, so asking one reads no shell's catalog.
export const NO_SHELL: Catalog = {
  values: {},
  languages: [],
  defaults: {},
};
