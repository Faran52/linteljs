import { withListItems } from '../../utils/listUtils';
import {
  blockOf,
  contentOf,
  type Entry,
  indentOf,
  inserted,
  isContent,
  linesOf,
  shifted,
} from '../../utils/yamlBlockUtils';

const EMPTY = /\{\s*\}/u;

const entryMerge = (own: Entry, tree: Entry, path: string): string[] => {
  const {
    value,
    head,
    below,
  } = own;
  const ours = tree.below.filter(isContent);

  // The value of a plain key is the project's.
  if (ours.length === 0) {
    return linesOf(own);
  }

  const block = blockOf(ours);
  const isEmpty = value.replace(EMPTY, '') === '';

  if (isEmpty && below.some(isContent)) {
    const merged = [head, ...blockMerge(below, ours, path)];

    return merged;
  }

  if (isEmpty) {
    const opened = head
      .replace(EMPTY, '')
      .trimEnd();
    const filled = [
      opened,
      ...shifted(ours, block.indent, indentOf(head) + 2),
      ...below,
    ];

    return filled;
  }

  if (value.startsWith('[') && block.isList) {
    const keys = block.entries
      .map(({ key }) => {
        return key;
      });
    const text = linesOf(own).join('\n');
    const open = text.indexOf('[');

    return withListItems(text, open, keys, path)
      .split('\n');
  }

  if (value.startsWith('{')) {
    throw new TypeError(`${path} keeps ${own.key} in braces: write it one key to a line, and run this again`);
  }

  return linesOf(own);
};

const blockMerge = (own: string[], tree: readonly string[], path: string): string[] => {
  const theirs = blockOf(own);
  const ours = blockOf(tree);

  if (theirs.isList !== ours.isList) {
    return own;
  }

  const byKey = new Map(ours.entries
    .map((entry) => {
      const keyed: [string, Entry] = [entry.key, entry];

      return keyed;
    }));
  const kept = theirs.entries
    .flatMap((entry) => {
      const match = byKey.get(entry.key);

      byKey.delete(entry.key);

      return match === undefined ? linesOf(entry) : entryMerge(entry, match, path);
    });
  const missing = [...byKey.values()]
    .flatMap((entry) => {
      const said = contentOf(entry);

      return shifted(said, ours.indent, theirs.indent);
    });

  const lines = [...theirs.lead, ...kept];

  return inserted(lines, missing);
};

// Line-based, like the pnpm merge: every key and value the project wrote stays as it is written, and the keys and list
// entries it lacks join them at every depth.
export const yarnrcMerge = (world: string, tree: string, path: string): string => {
  const lines = world.split('\n');
  const ours = tree.split('\n');
  const merged = blockMerge(lines, ours, path)
    .join('\n');

  return merged === world || merged.endsWith('\n') ? merged : `${merged}\n`;
};
