import { unquoted } from './listUtils';

interface Opening {
  key: string;
  // What stands beside the key, without its comment.
  value: string;
}

export interface Entry extends Opening {
  head: string;
  // All that sits under the head, and the blank lines and comments after.
  below: string[];
}

export interface Block {
  lead: string[];
  entries: Entry[];
  isList: boolean;
  indent: number;
}

const KEY = /^(?:"[^"]*"|'[^']*'|[^\s"'#][^#]*?):(?!\S)/u;

export const isContent = (line: string): boolean => {
  return /^\s*[^\s#]/u.test(line);
};

const isItem = (line: string): boolean => {
  return /^\s*-(?!\S)/u.test(line);
};

export const indentOf = (line: string): number => {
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

export const linesOf = ({ head, below }: Entry): string[] => {
  const lines = [head, ...below];

  return lines;
};

export const blockOf = (lines: readonly string[]): Block => {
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

export const shifted = (lines: readonly string[], from: number, to: number): string[] => {
  return lines
    .map((line) => {
      const depth = ' '.repeat(to);

      return `${depth}${line.slice(from)}`;
    });
};

// An entry without its blank lines and comments.
export const contentOf = (entry: Entry): string[] => {
  return linesOf(entry).filter(isContent);
};

// After the last line that says something, so the blank lines and comments of what follows stay with it.
export const inserted = (lines: readonly string[], added: readonly string[]): string[] => {
  const last = lines.findLastIndex(isContent);

  return lines.toSpliced(last + 1, 0, ...added);
};
