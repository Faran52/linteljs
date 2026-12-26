import { listItemsOf } from '../../utils/listUtils';
import {
  type Block,
  blockOf,
  contentOf,
  type Entry,
  inserted,
  isContent,
  linesOf,
  shifted,
} from '../../utils/yamlBlockUtils';
import { yarnrcMerge } from '../yarnrc/yarnrcMerge';

// The lines of an entry the file and the Tree both have.
type Settle = (own: Entry, tree: Entry) => string[];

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

const fileOf = (text: string): Block => {
  const lines = text.split('\n');

  return blockOf(lines);
};

const keyIn = ({ entries }: Block, key: string): Entry | undefined => {
  return entries
    .find((entry) => {
      return entry.key === key;
    });
};

const hasKey = (text: string, key: string): boolean => {
  const file = fileOf(text);

  return keyIn(file, key) !== undefined;
};

const treeLinesOf = (tree: Block, key: string): string[] => {
  const entry = keyIn(tree, key);

  return entry === undefined ? [] : contentOf(entry);
};

export const fileFirst: Settle = linesOf;

// The comment beside the version stays.
const treeFirst: Settle = ({ head, below }, tree) => {
  const comment = /\s#.*/u.exec(head)?.[0] ?? '';
  const around = below
    .filter((line) => {
      return !isContent(line);
    });
  const lines = [`${tree.head}${comment}`, ...around];

  return lines;
};

// The file's entries keep their order, and each one it lacks goes before the first that sorts after it.
const unionOf = (own: Block, tree: Block, settle: Settle): string[] => {
  const settled = own.entries
    .map((entry) => {
      const match = keyIn(tree, entry.key);

      return match === undefined ? linesOf(entry) : settle(entry, match);
    });
  const missing = tree.entries
    .filter(({ key }) => {
      return keyIn(own, key) === undefined;
    })
    .toSorted((left, right) => {
      return left.key.localeCompare(right.key, 'en');
    });

  const addedAt = (place: number): string[] => {
    return missing
      .filter(({ key }) => {
        const after = own.entries
          .findIndex((entry) => {
            return entry.key.localeCompare(key, 'en') > 0;
          });

        return place === (after === -1 ? own.entries.length : after);
      })
      .flatMap(contentOf);
  };

  const kept = settled
    .flatMap((lines, index) => {
      const added = addedAt(index + 1);

      return inserted(lines, added);
    });

  const union = [
    ...addedAt(0),
    ...own.lead,
    ...kept,
  ];

  return union;
};

// The union of the file's entries and the Tree's, prepended when the file lacks the block.
const withUnion = (
  remainder: string,
  tree: Block,
  key: string,
  settle: Settle,
  path: string,
): string => {
  const block = treeLinesOf(tree, key);

  if (block.length === 0) {
    return remainder;
  }

  const file = fileOf(remainder);
  const opening = keyIn(file, key);

  if (opening === undefined) {
    const prepended = [...block, remainder];

    return prepended.join('\n');
  }

  // The yarnrc merge reads a value beside its key, and joins the one key it is given.
  if (/^[^&]/u.test(opening.value)) {
    const added = block.join('\n');

    return yarnrcMerge(remainder, added, path);
  }

  const own = blockOf(opening.below);
  const added = block.slice(1);
  const { indent } = own.entries.length === 0 ? blockOf(added) : own;
  const aligned = shifted(added, blockOf(added).indent, indent);
  const union = unionOf(own, blockOf(aligned), settle);
  const filled = [opening.head, ...union];
  const lines = file.entries
    .flatMap((entry) => {
      return entry === opening ? filled : linesOf(entry);
    });

  const merged = [...file.lead, ...lines];

  return merged.join('\n');
};

// Tree blocks the file lacks, joined after a blank line.
const appended = (text: string, block: readonly string[]): string => {
  const above = text.trimEnd();
  const added = block.join('\n');

  return above === '' ? added : `${above}\n\n${added}`;
};

// Line-based: a YAML round-trip would reformat every line the user wrote. `catalogSettle` settles a version both have.
export const pnpmWorkspaceUnion = (world: string, tree: string, path: string, catalogSettle: Settle): string => {
  const ours = fileOf(tree);
  const remainder = world
    .replace(SUPERSEDED, '')
    .replace(/^\n+/u, '');
  const builds = withUnion(remainder, ours, 'allowBuilds', fileFirst, path);
  const catalog = withUnion(builds, ours, 'catalog', catalogSettle, path);
  const exclusions = hasKey(catalog, 'minimumReleaseAgeExclude') ? [] : treeLinesOf(ours, 'minimumReleaseAgeExclude');
  const withAge = hasKey(catalog, 'minimumReleaseAge')
    ? catalog
    : appended(catalog, [...treeLinesOf(ours, 'minimumReleaseAge'), ...exclusions]);
  const excluded = hasKey(withAge, 'minimumReleaseAgeExclude')
    ? withUnion(withAge, ours, 'minimumReleaseAgeExclude', fileFirst, path)
    : withAge;
  const withOverrides = hasKey(excluded, 'overrides')
    ? withUnion(excluded, ours, 'overrides', fileFirst, path)
    : appended(excluded, treeLinesOf(ours, 'overrides'));
  const packages = treeLinesOf(ours, 'packages');
  const withPackages = packages.length === 0 || hasKey(withOverrides, 'packages')
    ? withOverrides
    : `${packages.join('\n')}\n\n${withOverrides}`;

  // `trimEnd`: an anchored `\n+$` is the shape `sonarjs/super-linear-regex` reports.
  return `${withPackages.trimEnd()}\n`;
};

export const pnpmWorkspaceMerge = (world: string, tree: string, path: string): string => {
  return pnpmWorkspaceUnion(world, tree, path, treeFirst);
};
