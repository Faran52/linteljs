import { type Share } from '@assemble/utils/shareUtils';

import { INTEROP_MODULES } from '../constants';

// An option as TypeScript reads it: in any case, and `null` for one unset.
export const optionOf = (options: Share, name: string): string | undefined => {
  const { [name]: value = null } = options;
  const text = JSON.stringify(value)
    .replaceAll('"', '')
    .toLowerCase();

  return value === null ? undefined : text;
};

// Whether TypeScript 5 left `esModuleInterop` off by itself, which 6 turns on.
export const isInteropOff = (options: Share): boolean => {
  const module = optionOf(options, 'module');

  return !INTEROP_MODULES.has(module) && optionOf(options, 'esModuleInterop') === undefined;
};
