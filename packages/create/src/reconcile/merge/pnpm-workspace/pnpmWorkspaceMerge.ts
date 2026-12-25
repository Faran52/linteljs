import { takeWhile } from 'es-toolkit';

import { listItemsOf, unquoted } from '../../utils/listUtils';
import { yarnrcMerge } from '../yarnrc/yarnrcMerge';

type Union = (own: readonly string[], theirs: readonly string[]) => string[];

// create-next-app opts out of exactly the builds linteljs opts into; left in, pnpm refuses the install.
const SUPERSEDED = /^ignoredBuiltDependencies:.*(?:\n(?![^\s\]\-]).*)*\n?/mu;

// What the merge drops, undefined where the file has none.
export const supersededIn = (text: string, path: string): string[] | undefined => {
  const block = SUPERSEDED.exec(text)?.[0];

  if (block === undefined) {
    return undefined;
  }

  const value = block
    .slice(block.indexOf(':') + 1)
    .trim();
  const list = value.startsWith('[') ? value : `[${value}\n]`;

  return listItemsOf(list, 0, path)
    .filter((item) => {
      return item !== '-';
    });
};

const startOf = (lines: readonly string[], key: string): number => {
  return lines
    .findIndex((line) => {
      return line.startsWith(`${key}:`);
    });
};

const entriesAfter = (lines: readonly string[], start: number): string[] => {
  const below = lines.slice(start + 1);

  return takeWhile(below, (line) => {
    return /^(?:\s+|- )\S/u.test(line);
  });
};

const blockOf = (lines: readonly string[], key: string): string[] => {
  const start = startOf(lines, key);
  const header = lines[start];

  if (header === undefined) {
    return [];
  }

  const block = [header, ...entriesAfter(lines, start)];

  return block;
};

const hasKey = (text: string, key: string): boolean => {
  const lines = text.split('\n');

  return startOf(lines, key) !== -1;
};

const keyOf = (entry: string): string => {
  const key = entry
    .trim()
    .replace('- ', '')
    .replace(/('[^']*'|"[^"]*"|[^:]*).*/u, '$1');

  return unquoted(key);
};

// Entries of `first` stay; `second` adds the keys `first` lacks.
const unionOf = (first: readonly string[], second: readonly string[]): string[] => {
  const firstKeys = new Set(first.map(keyOf));
  const missing = second
    .filter((entry) => {
      const key = keyOf(entry);

      return !firstKeys.has(key);
    });

  const entries = [...first, ...missing];

  return entries
    .toSorted((left, right) => {
      const leftKey = keyOf(left);
      const rightKey = keyOf(right);

      return leftKey.localeCompare(rightKey, 'en');
    });
};

export const fileFirst: Union = unionOf;

const treeFirst: Union = (own, theirs) => {
  return unionOf(theirs, own);
};

// At the depth of the file's own entries, since YAML takes one depth per block.
const alignedTo = (own: readonly string[], entries: readonly string[]): string[] => {
  return entries
    .map((entry) => {
      const [first = entry] = own;
      const depth = first.length - first.trimStart().length;
      const indent = first.slice(0, depth);

      return `${indent}${entry.trim()}`;
    });
};

// The union of the file's entries and the Tree's, prepended when the file lacks the block.
const withUnion = (
  remainder: string,
  tree: readonly string[],
  key: string,
  union: Union,
  path: string,
): string => {
  const block = blockOf(tree, key);
  const [header, ...entries] = block;

  if (header === undefined) {
    return remainder;
  }

  const lines = remainder.split('\n');
  const start = startOf(lines, key);
  const opening = lines[start];

  if (opening === undefined) {
    const prepended = [
      header,
      ...entries,
      remainder,
    ];

    return prepended.join('\n');
  }

  const value = opening
    .slice(key.length + 1)
    .trimStart();

  // The yarnrc merge reads a value beside its key, past a comment or an anchor, and joins the one key it is given.
  if (/^[^#&]/u.test(value)) {
    const added = block.join('\n');

    return yarnrcMerge(remainder, added, path);
  }

  const own = entriesAfter(lines, start);
  const theirs = alignedTo(own, entries);
  const first = start + 1;

  return lines
    .toSpliced(first, own.length, ...union(own, theirs))
    .join('\n');
};

// Tree blocks the file lacks, joined after a blank line.
const appended = (text: string, block: readonly string[]): string => {
  const above = text.trimEnd();
  const added = block.join('\n');

  return above === '' ? added : `${above}\n\n${added}`;
};

// Line-based: a YAML round-trip would reformat every line the user wrote. `catalogUnion` settles a version both have.
export const pnpmWorkspaceUnion = (world: string, tree: string, path: string, catalogUnion: Union): string => {
  const lines = tree.split('\n');
  const remainder = world
    .replace(SUPERSEDED, '')
    .replace(/^\n+/u, '');
  const builds = withUnion(remainder, lines, 'allowBuilds', fileFirst, path);
  const catalog = withUnion(builds, lines, 'catalog', catalogUnion, path);
  const exclusions = hasKey(catalog, 'minimumReleaseAgeExclude') ? [] : blockOf(lines, 'minimumReleaseAgeExclude');
  const withAge = hasKey(catalog, 'minimumReleaseAge')
    ? catalog
    : appended(catalog, [...blockOf(lines, 'minimumReleaseAge'), ...exclusions]);
  const excluded = hasKey(withAge, 'minimumReleaseAgeExclude')
    ? withUnion(withAge, lines, 'minimumReleaseAgeExclude', fileFirst, path)
    : withAge;
  const withOverrides = hasKey(excluded, 'overrides')
    ? withUnion(excluded, lines, 'overrides', fileFirst, path)
    : appended(excluded, blockOf(lines, 'overrides'));
  const packages = blockOf(lines, 'packages');
  const withPackages = packages.length === 0 || hasKey(withOverrides, 'packages')
    ? withOverrides
    : `${packages.join('\n')}\n\n${withOverrides}`;

  // `trimEnd`: an anchored `\n+$` is the shape `sonarjs/super-linear-regex` reports.
  return `${withPackages.trimEnd()}\n`;
};

export const pnpmWorkspaceMerge = (world: string, tree: string, path: string): string => {
  return pnpmWorkspaceUnion(world, tree, path, treeFirst);
};
