import { parsedAs } from '@utils/objectUtils';

import { type Answered } from '@choices/read/manifest/manifestReader';

import { isShare } from '../../utils/shareUtils';

import {
  BIDI_ISOLATES,
  HEX,
  TWIN_SUFFIX,
} from './constants';

// Under msw a twin's words take the plain key's place; no project keeps a twin.
export const localeWriter = (text: string, mocking: Answered['mocking']): string => {
  const words = parsedAs(text, isShare);

  if (words === null) {
    throw new TypeError('a locale file is not an object');
  }

  const entries = Object.entries(words)
    .filter(([key]) => {
      return !key.endsWith(TWIN_SUFFIX);
    })
    .map(([key, value]) => {
      const twin = `${key}${TWIN_SUFFIX}`;
      const isTwinned = mocking === 'msw' && Object.hasOwn(words, twin);
      const entry: [string, unknown] = [key, isTwinned ? words[twin] : value];

      return entry;
    });
  const kept = Object.fromEntries(entries);
  const written = JSON.stringify(kept, null, 2)
    .replace(BIDI_ISOLATES, (mark) => {
      const code = mark
        .charCodeAt(0)
        .toString(HEX);

      return `\\u${code}`;
    });

  return `${written}\n`;
};
