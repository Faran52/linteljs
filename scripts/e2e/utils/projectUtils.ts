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

const REQUIRED = /^ +(?<name>\S+): (?<held>\S+), where linteljs sets up (?<range>\S+) \(.*check fails without it/gmu;

// What a run under `--yes` says its gate cannot do without, as its owner would then set it. Every other kept version
// stays, so the gate runs on those.
export const requiredVersionsTaken = (root: string, output: string): void => {
  const path = join(root, 'package.json');
  const required = [...output.matchAll(REQUIRED)];

  if (required.length === 0) {
    throw new Error('create --existing named no version its gate needs, and the project is on ESLint 9');
  }

  let text = readFileSync(path, 'utf8');

  for (const { groups } of required) {
    const {
      name = '',
      held = '',
      range = '',
    } = { ...groups };

    text = text.replace(`"${name}": "${held}"`, `"${name}": "${range}"`);
  }

  writeFileSync(path, text);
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
