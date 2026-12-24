import { partition, uniq } from 'es-toolkit';

import {
  LINTELJS_PLUGIN,
  NOT_SOURCE,
  OTHER_FOLDERS,
  PLUGINS_FOLDER,
  SOURCE_FILE,
} from '../run/source/constants';

export interface Sources {
  // At the project root, each with source under it.
  readonly folders: readonly string[];
  // Source at the root itself, such as a `proxy.ts`.
  readonly files: readonly string[];
}

const byName = (left: string, right: string): number => {
  return left.localeCompare(right, 'en');
};

// The project's own plugins sit beside ours, so each stands for itself.
const topOf = (path: string): string => {
  const start = path.startsWith(PLUGINS_FOLDER) ? PLUGINS_FOLDER.length : 0;
  const end = path.indexOf('/', start);

  return end === -1 ? path : path.slice(0, end);
};

// Where a project keeps its source, read from the files it tracks.
export const sourcesOf = (paths: readonly string[]): Sources => {
  const source = paths
    .filter((path) => {
      return SOURCE_FILE.test(path) && !NOT_SOURCE.test(path) && !path.startsWith(LINTELJS_PLUGIN);
    });
  const [nested, files] = partition(source, (path) => {
    return topOf(path) !== path;
  });
  const tops = nested
    .map(topOf)
    .filter((folder) => {
      return !OTHER_FOLDERS.includes(folder);
    });
  const sources: Sources = {
    folders: uniq(tops)
      .toSorted(byName),
    files: files.toSorted(byName),
  };

  return sources;
};
