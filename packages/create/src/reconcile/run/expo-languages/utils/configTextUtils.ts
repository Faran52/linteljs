import { type LocalePlatform } from '@assemble/write/utils/localizationUtils';

import {
  PLATFORM_LISTS,
  QUOTED,
  SHARED_LIST,
  STRING_OR_COMMENT,
} from '../constants';

export const withoutComments = (text: string): string => {
  return text.replaceAll(STRING_OR_COMMENT, '$<string>');
};

// One list may serve both systems.
export const isSharedIn = (text: string): boolean => {
  return SHARED_LIST.test(text);
};

// A list that is no plain literal cannot be read, so a locale quoted anywhere in the file counts as declared.
export const localesIn = (text: string, platform: LocalePlatform): string[] => {
  const list = SHARED_LIST.exec(text) ?? PLATFORM_LISTS[platform].exec(text);
  const items = list?.groups?.['items'];
  const unread = items?.replaceAll(QUOTED, '') ?? text;
  const isPlain = /^[\s,]*$/u.test(unread);
  const source = isPlain ? String(items) : text;
  const literals = [...source.matchAll(QUOTED)];

  return literals
    .map(([literal]) => {
      return literal.slice(1, -1);
    });
};
