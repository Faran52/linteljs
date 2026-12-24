import { unquoted, withListItems } from '../../utils/listUtils';

interface Opening {
  key: string;
  // What stands beside the key, without its comment.
  value: string;
}

interface Entry extends Opening {
  head: string;
  // All that sits under the head, and the blank lines and comments after.
  below: string[];
}

interface Block {
  lead: string[];
  entries: Entry[];
  isList: boolean;
  indent: number;
}

const KEY = /^(?:"[^"]*"|'[^']*'|[^\s"'#][^#]*?):(?!\S)/u;

const EMPTY = /\{\s*\}/u;

const isContent = (line: string): boolean => {
  return /^\s*[^\s#]/u.test(line);
};

const isItem = (line: string): boolean => {
  return /^\s*-(?!\S)/u.test(line);
};

const indentOf = (line: string): number => {
  return line.length - line.trimStart().length;
};

// Of what follows a dash or a colon, so a comment has a space before it.
const withoutComment = (text: string): string => {
  return text
    .replace(/\s#.*/u, '')
    .trim();
};

const openingOf = (line: string): Opening | undefined => {
  const text = line.trim();

  if (isItem(line)) {
    const item = withoutComment(text.slice(1));
    const listed: Opening = {
      key: unquoted(item),
      value: item,
    };

    return listed;
  }

  const head = KEY.exec(text)?.[0];

  if (head === undefined) {
    return undefined;
  }

  const key = head.slice(0, -1);
  const beside = text.slice(head.length);
  const opening: Opening = {
    key: unquoted(key),
    value: withoutComment(beside),
  };

  return opening;
};

const linesOf = ({ head, below }: Entry): string[] => {
  const lines = [head, ...below];

  return lines;
};

const blockOf = (lines: readonly string[]): Block => {
  const openings = lines
    .filter((line) => {
      return openingOf(line) !== undefined;
    });
  const [indent = 0] = openings.map(indentOf);
  const isList = openings
    .slice(0, 1)
    .some(isItem);
  const block: Block = {
    lead: [],
    entries: [],
    isList,
    indent,
  };

  for (const line of lines) {
    // A list may sit at its own key's depth, so its items open no entry of the mapping around it.
    const isBeside = indentOf(line) === indent && isItem(line) === isList;
    const opening = isBeside ? openingOf(line) : undefined;
    const open = block.entries.at(-1);

    if (opening !== undefined) {
      block.entries.push({
        ...opening,
        head: line,
        below: [],
      });
    }
    else if (open === undefined) {
      block.lead.push(line);
    }
    else {
      open.below.push(line);
    }
  }

  return block;
};

const shifted = (lines: readonly string[], from: number, to: number): string[] => {
  return lines
    .map((line) => {
      const depth = ' '.repeat(to);

      return `${depth}${line.slice(from)}`;
    });
};

// After the last line that says something, so the blank lines and comments of what follows stay with it.
const inserted = (lines: readonly string[], added: readonly string[]): string[] => {
  const last = lines.findLastIndex(isContent);

  return lines.toSpliced(last + 1, 0, ...added);
};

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
      const said = linesOf(entry).filter(isContent);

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
