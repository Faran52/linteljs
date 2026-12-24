import { type Share } from '@assemble/utils/shareUtils';

// An option as TypeScript reads it: in any case, and `null` for one unset.
export const optionOf = (options: Share, name: string): string | undefined => {
  const { [name]: value = null } = options;
  const text = JSON.stringify(value)
    .replaceAll('"', '')
    .toLowerCase();

  return value === null ? undefined : text;
};
