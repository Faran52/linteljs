import { posix } from 'node:path';

import { EXTENSIONS } from '../../constants';

export type Files = ReadonlyMap<string, string>;

// TypeScript's lookup: the path, an added extension, an index file, and a `.js` spelling of a TypeScript source.
export const isFile = (files: Files, base: string): boolean => {
  const stem = base.replace(/\.[cm]?jsx?$/u, '');
  const spellings = EXTENSIONS
    .flatMap((extension) => {
      const spelled = [
        `${base}${extension}`,
        `${base}/index${extension}`,
        `${stem}${extension}`,
      ];

      return spelled;
    });
  const candidates = [base, ...spellings];

  return candidates
    .some((candidate) => {
      const normalized = posix.normalize(candidate);

      return files.has(normalized);
    });
};
