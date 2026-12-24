import {
  globSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

import { union } from 'es-toolkit';

import { parsedAs } from '@utils/objectUtils';

import { isShare, stringRecordOf } from '@assemble/utils/shareUtils';

import { EXISTING_PROJECT } from '../existing-project/constants.ts';

// Each file's time and size, so a rewrite with the same content shows too.
export type Snapshot = ReadonlyMap<string, string>;

// The project somebody already has, at `root`.
export const existingProjectWritten = (root: string): void => {
  for (const [path, text] of Object.entries(EXISTING_PROJECT)) {
    const file = join(root, path);
    const folder = dirname(file);

    mkdirSync(folder, { recursive: true });
    writeFileSync(file, text);
  }
};

const SKIPPED = new Set(['node_modules', '.git']);

const filesIn = (dir: string): string[] => {
  return readdirSync(dir, { withFileTypes: true })
    .filter(({ name }) => {
      return !SKIPPED.has(name);
    })
    .flatMap((entry) => {
      const path = join(dir, entry.name);

      return entry.isDirectory() ? filesIn(path) : path;
    });
};

export const snapshotOf = (root: string): Snapshot => {
  const entries = filesIn(root)
    .map((path) => {
      const { mtimeMs, size } = lstatSync(path);
      const entry: [string, string] = [path, `${String(mtimeMs)} ${String(size)}`];

      return entry;
    });

  return new Map(entries);
};

export const changedBetween = (before: Snapshot, after: Snapshot): string[] => {
  return union([...before.keys()], [...after.keys()])
    .filter((path) => {
      return before.get(path) !== after.get(path);
    });
};

// The root last, as its scripts cover the projects.
export const projectDirsOf = (root: string): string[] => {
  const manifests = globSync('{apps,packages}/*/package.json', { cwd: root });
  const dirs = manifests
    .map((path) => {
      return join(root, path, '..');
    })
    .sort((a, b) => {
      return a.localeCompare(b, 'en');
    });
  const all = [...dirs, root];

  return all;
};

export const manifestRecordOf = (dir: string, key: 'scripts' | 'dependencies'): Record<string, string> => {
  const path = join(dir, 'package.json');
  const manifest = parsedAs(readFileSync(path, 'utf8'), isShare);

  if (manifest === null) {
    throw new Error(`${path} is not an object`);
  }

  return stringRecordOf(manifest, key);
};
