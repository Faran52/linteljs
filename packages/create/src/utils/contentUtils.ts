import { isString } from 'es-toolkit';

// A file's text, or its bytes where they are not UTF-8, as an image's are not.
export type Content = string | Uint8Array;

export const textOf = (content: Content | null | undefined): string => {
  return isString(content) ? content : '';
};
