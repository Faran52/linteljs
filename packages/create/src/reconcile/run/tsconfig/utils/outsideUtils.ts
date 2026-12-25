import { posix } from 'node:path';

import { union, uniq } from 'es-toolkit';

import { type Tsconfigs } from '../../../types';
import {
  NESTED_TSCONFIG,
  TSCONFIG,
  TYPED,
  UNLINTED,
} from '../constants';

import { type Configs, isInput } from './inputUtils';

export interface OutsideInput {
  readonly configs: Configs;
  // The configs the linter looks a file up in.
  readonly holders: readonly string[];
  readonly listed: Tsconfigs['listed'];
  readonly tracked: readonly string[];
  // What this run writes, beside what git tracks.
  readonly written: readonly string[];
  // Whether a config of ours holds a file already.
  readonly isOurs: (path: string) => boolean;
}

// From the highest down.
export const foldersOf = (path: string): string[] => {
  const segments = path
    .split('/')
    .slice(0, -1);

  return segments
    .map((_segment, index) => {
      return segments
        .slice(0, index + 1)
        .join('/');
    });
};

// The highest folder that holds nothing else, so a file added there later is covered too. No wildcard takes in a name
// that starts with a dot.
const globOf = (file: string, taken: ReadonlySet<string>): string => {
  const folder = foldersOf(file)
    .find((candidate) => {
      const rest = file.slice(candidate.length);

      return !taken.has(candidate) && !rest.includes('/.');
    });

  return folder === undefined ? file : `${folder}/**/*`;
};

// The TypeScript no config takes in, as `include` lists it. A folder with a tsconfig.json answers for itself.
export const outsideOf = ({
  configs,
  holders,
  listed,
  tracked,
  written,
  isOurs,
}: OutsideInput): string[] => {
  const files = union([...tracked], [...written])
    .filter((path) => {
      return TYPED.test(path) && !UNLINTED.test(path);
    });
  const known: ReadonlySet<string> = listed === null ? new Set() : new Set(tracked);
  const matched = files
    .filter((path) => {
      return holders
        .some((holder) => {
          return isInput(configs, holder, path) && (holder !== TSCONFIG || !known.has(path));
        });
    });
  const held = union([...new Set(listed)], matched);
  const heldPaths = new Set(held);
  const nested = tracked
    .filter((path) => {
      return NESTED_TSCONFIG.test(path);
    })
    .map((path) => {
      return `${posix.dirname(path)}/`;
    });
  const outside = files
    .filter((path) => {
      const isNested = nested
        .some((folder) => {
          return path.startsWith(folder);
        });

      return !heldPaths.has(path) && !isNested && !isOurs(path);
    });
  const loose = new Set(outside);
  const others = files
    .filter((path) => {
      return !loose.has(path);
    });
  const folders = union(held, others)
    .flatMap(foldersOf);
  const taken = new Set(folders);
  const globs = outside
    .map((file) => {
      return globOf(file, taken);
    });

  return uniq(globs)
    .toSorted((left, right) => {
      return left.localeCompare(right, 'en');
    });
};
