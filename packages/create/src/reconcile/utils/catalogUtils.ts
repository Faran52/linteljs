import { unquoted } from './listUtils';

export interface EntryLine {
  // Its place among the file's lines.
  readonly index: number;
  readonly name: string;
  // As the file spells it, quotes included.
  readonly range: string;
  readonly before: string;
  readonly after: string;
}

// Down to the range, the space before it included.
const ENTRY_KEY = /^\s+(?:'[^']*'|"[^"]*"|[^\s"'#:][^\s:]*)\s*:\s+/u;

const ENTRY_RANGE = /^(?:'[^']*'|"[^"]*"|[^\s"'#][^#]*)/u;

const entryLineOf = (line: string, index: number): EntryLine | null => {
  const before = ENTRY_KEY.exec(line)?.[0];

  if (before === undefined) {
    return null;
  }

  const value = line.slice(before.length);
  const range = ENTRY_RANGE
    .exec(value)?.[0]
    .trimEnd();

  if (range === undefined) {
    return null;
  }

  const key = before
    .trim()
    .slice(0, -1)
    .trimEnd();
  const found: EntryLine = {
    index,
    name: unquoted(key),
    range,
    before,
    after: value.slice(range.length),
  };

  return found;
};

// The entries of a top-level block, one per line.
export const entryLinesOf = (text: string, block: string): EntryLine[] => {
  const found: EntryLine[] = [];
  const heading = new RegExp(String.raw`^(?<quote>["']?)${block}\k<quote>\s*:`, 'u');
  let isInside = false;

  for (const [index, line] of text
    .split('\n')
    .entries()) {
    if (/^[^\s#]/u.test(line)) {
      isInside = heading.test(line);
    }

    const entry = isInside ? entryLineOf(line, index) : null;

    if (entry !== null) {
      found.push(entry);
    }
  }

  return found;
};

// `catalogs` is another key.
export const catalogLinesOf = (text: string): EntryLine[] => {
  return entryLinesOf(text, 'catalog');
};

// The line with another range, in the quotes the file gives it.
export const movedLineOf = ({
  range,
  before,
  after,
}: EntryLine, to: string): string => {
  const moved = range
    .replace(unquoted(range), () => {
      return to;
    });

  return `${before}${moved}${after}`;
};
