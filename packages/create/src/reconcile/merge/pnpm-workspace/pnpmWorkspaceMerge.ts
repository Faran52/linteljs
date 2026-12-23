// create-next-app opts out of exactly the builds linteljs opts into; left in, pnpm refuses the install.
const SUPERSEDED_KEY = 'ignoredBuiltDependencies:';

const isTopLevel = (line: string): boolean => {
  return line !== '' && !/^[\s-]/u.test(line);
};

const withoutSuperseded = (world: string): string => {
  const kept: string[] = [];
  let dropping = false;

  for (const line of world.split('\n')) {
    if (isTopLevel(line)) {
      dropping = line.startsWith(SUPERSEDED_KEY);
    }

    if (!dropping) {
      kept.push(line);
    }
  }

  return kept.join('\n');
};

const startOf = (lines: readonly string[], key: string): number => {
  return lines
    .findIndex((line) => {
      return line.startsWith(`${key}:`);
    });
};

// The appended '' always ends the block, even in a file with no final newline.
const stopOf = (lines: readonly string[], start: number): number => {
  const ended = [...lines, ''];

  return ended
    .findIndex((line, index) => {
      return index > start && !/^(?:\s+|- )\S/u.test(line);
    });
};

const blockOf = (lines: readonly string[], key: string): string[] => {
  const start = startOf(lines, key);

  if (start === -1) {
    return [];
  }

  const stop = stopOf(lines, start);

  return lines.slice(start, stop);
};

const hasKey = (text: string, key: string): boolean => {
  const lines = text.split('\n');

  return startOf(lines, key) !== -1;
};

const keyOf = (entry: string): string => {
  return entry
    .trim()
    .replace(/^- /u, '')
    .replace(/^'([^']*)'.*$|^([^:]*):.*$/u, '$1$2');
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

// At the depth of the file's own entries, since YAML takes one depth per block.
const alignedTo = (own: readonly string[], entries: readonly string[]): string[] => {
  const [first = '  '] = own;
  const depth = first.length - first.trimStart().length;
  const indent = first.slice(0, depth);

  return entries
    .map((entry) => {
      return `${indent}${entry.trim()}`;
    });
};

// The union of the file's entries and the Tree's, prepended when the file lacks the block.
const withUnion = (remainder: string, tree: readonly string[], key: string, winner: 'file' | 'tree'): string => {
  const block = blockOf(tree, key);

  if (block.length === 0) {
    return remainder;
  }

  const lines = remainder.split('\n');
  const start = startOf(lines, key);

  if (start === -1) {
    return `${block.join('\n')}\n${remainder}`;
  }

  const stop = stopOf(lines, start);
  const own = lines.slice(start + 1, stop);
  const theirs = alignedTo(own, block.slice(1));
  const entries = winner === 'tree' ? unionOf(theirs, own) : unionOf(own, theirs);
  const merged = [
    ...lines.slice(0, start + 1),
    ...entries,
    ...lines.slice(stop),
  ];

  return merged.join('\n');
};

// A Tree block the file lacks, joined after a blank line.
const appended = (text: string, block: readonly string[], key: string): string => {
  if (block.length === 0 || hasKey(text, key)) {
    return text;
  }

  const added = block.join('\n');

  return text.trim() === '' ? added : `${text.trimEnd()}\n\n${added}`;
};

// Line-based: a YAML round-trip would reformat every line the user wrote.
export const pnpmWorkspaceMerge = (world: string, tree: string): string => {
  const lines = tree.split('\n');
  const remainder = withoutSuperseded(world)
    .replace(/^\n+/u, '');
  const builds = withUnion(remainder, lines, 'allowBuilds', 'file');
  const catalog = withUnion(builds, lines, 'catalog', 'tree');
  const releaseAge = [...blockOf(lines, 'minimumReleaseAge'), ...blockOf(lines, 'minimumReleaseAgeExclude')];
  const withAge = appended(catalog, releaseAge, 'minimumReleaseAge');
  const excluded = hasKey(withAge, 'minimumReleaseAgeExclude')
    ? withUnion(withAge, lines, 'minimumReleaseAgeExclude', 'file')
    : withAge;
  const withOverrides = hasKey(excluded, 'overrides')
    ? withUnion(excluded, lines, 'overrides', 'file')
    : appended(excluded, blockOf(lines, 'overrides'), 'overrides');
  const packages = blockOf(lines, 'packages');
  const withPackages = packages.length === 0 || hasKey(withOverrides, 'packages')
    ? withOverrides
    : `${packages.join('\n')}\n\n${withOverrides}`;

  // `trimEnd`: an anchored `\n+$` is the shape `sonarjs/super-linear-regex` reports.
  return `${withPackages.trimEnd()}\n`;
};
