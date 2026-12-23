import { unquoted, withListItems } from '../../utils/listUtils';

interface Entry {
  key: string;
  // The key's line, then all that sits under it and the blank lines and comments after.
  lines: string[];
}

interface Block {
  lead: string[];
  entries: Entry[];
  isList: boolean;
  indent: number;
}

const KEY = /^(?<key>"[^"]*"|'[^']*'|[^\s"'#][^#]*?):(?:\s(?<value>.*))?$/u;

const isContent = (line: string): boolean => {
  const text = line.trim();

  return text !== '' && !text.startsWith('#');
};

const isItem = (line: string): boolean => {
  return /^\s*-(?:\s|$)/u.test(line);
};

const indentOf = (line: string): number => {
  return line.length - line.trimStart().length;
};

const withoutComment = (text: string): string => {
  return text
    .replace(/(?:^|\s)#.*$/u, '')
    .trim();
};

const keyOf = (line: string): string => {
  const text = line.trim();

  if (isItem(line)) {
    const item = withoutComment(text.slice(1));

    return unquoted(item);
  }

  const key = KEY.exec(text)?.groups?.['key'] ?? text;

  return unquoted(key);
};

const valueOf = (line: string): string => {
  const text = line.trim();
  const value = KEY.exec(text)?.groups?.['value'] ?? '';

  return withoutComment(value);
};

const blockOf = (lines: readonly string[]): Block => {
  const first = lines.find(isContent) ?? '';
  const block: Block = {
    lead: [],
    entries: [],
    isList: isItem(first),
    indent: indentOf(first),
  };

  for (const line of lines) {
    // A list may sit at its own key's depth, so its items open no entry of the mapping around it.
    const isHead = isContent(line) && indentOf(line) === block.indent && isItem(line) === block.isList;
    const open = block.entries.at(-1);

    if (isHead) {
      block.entries.push({
        key: keyOf(line),
        lines: [line],
      });
    }
    else if (open === undefined) {
      block.lead.push(line);
    }
    else {
      open.lines.push(line);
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
  const [head = '', ...children] = own.lines;
  const ours = tree.lines
    .slice(1)
    .filter(isContent);

  // The value of a plain key is the project's.
  if (ours.length === 0) {
    return own.lines;
  }

  const block = blockOf(ours);
  const value = valueOf(head);

  if (value.startsWith('[') && block.isList) {
    const keys = block.entries
      .map(({ key }) => {
        return key;
      });
    const text = own.lines.join('\n');
    const open = text.indexOf('[');

    return withListItems(text, open, keys, path)
      .split('\n');
  }

  if (value.startsWith('{') && !/^\{\s*\}$/u.test(value)) {
    throw new TypeError(`${path} keeps ${own.key} in braces: write it one key to a line, and run this again`);
  }

  if (value !== '' && !value.startsWith('{')) {
    return own.lines;
  }

  if (value === '' && children.some(isContent)) {
    const merged = [head, ...blockMerge(children, ours, path)];

    return merged;
  }

  const opened = head
    .replace(/\{\s*\}/u, '')
    .trimEnd();
  const below = shifted(ours, block.indent, indentOf(head) + 2);
  const filled = [
    opened,
    ...below,
    ...children,
  ];

  return filled;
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

      return match === undefined ? entry.lines : entryMerge(entry, match, path);
    });
  const missing = [...byKey.values()]
    .flatMap(({ lines }) => {
      const said = lines.filter(isContent);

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
