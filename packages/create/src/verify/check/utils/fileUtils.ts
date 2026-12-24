import { posix } from 'node:path';

import { textOf } from '@utils/contentUtils';

import { stringsOf } from '@assemble/utils/shareUtils';

import { EXTENSIONS, type Tree } from '../../constants';

export type Files = ReadonlyMap<string, string>;

// Every written path with its text, and every path a share's generator writes later, empty.
export const filesOf = (tree: Tree): Files => {
  const generated = tree.projects
    .flatMap(({ dir, shares }) => {
      return shares
        .flatMap(({ share }) => {
          return stringsOf(share, 'generated');
        })
        .map((path) => {
          const entry: [string, string] = [posix.join(dir, path), ''];

          return entry;
        });
    });
  const written = tree.writes
    .map((write) => {
      const entry: [string, string] = [write.path, textOf(write.content)];

      return entry;
    });

  return new Map([...generated, ...written]);
};

// TypeScript's lookup: the path, an added extension, an index file, and a `.js` spelling of a TypeScript source.
export const fileAt = (files: Files, base: string): string | undefined => {
  const path = posix.normalize(base);
  const index = posix.join(base, 'index');
  const stem = path.replace(/\.[cm]?jsx?$/u, '');

  if (files.has(path)) {
    return path;
  }

  for (const extension of EXTENSIONS) {
    const spelled = [
      `${path}${extension}`,
      `${index}${extension}`,
      `${stem}${extension}`,
    ];
    const placed = spelled
      .find((candidate) => {
        return files.has(candidate);
      });

    if (placed !== undefined) {
      return placed;
    }
  }

  return undefined;
};

export const isFile = (files: Files, base: string): boolean => {
  return fileAt(files, base) !== undefined;
};
