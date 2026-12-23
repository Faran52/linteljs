import { unquoted } from './listUtils';

export interface CatalogLine {
  // Its place among the file's lines.
  readonly index: number;
  readonly name: string;
  // As the file spells it, quotes included.
  readonly range: string;
  readonly before: string;
  readonly after: string;
}

const CATALOG_KEY = /^(?<quote>["']?)catalog\k<quote>\s*:/u;

const ENTRY_KEY = /^\s+(?<key>'[^']*'|"[^"]*"|[^\s"'#:][^\s:]*)\s*:\s+/u;

const ENTRY_RANGE = /^(?:'[^']*'|"[^"]*"|[^\s"'#][^#]*)/u;

const catalogLineOf = (line: string, index: number): CatalogLine | null => {
  const key = ENTRY_KEY.exec(line);
  const before = key?.[0] ?? '';
  const value = line.slice(before.length);
  const range = ENTRY_RANGE
    .exec(value)?.[0]
    .trimEnd();
  const name = key?.groups?.['key'];

  if (name === undefined || range === undefined) {
    return null;
  }

  const found: CatalogLine = {
    index,
    name: unquoted(name),
    range,
    before,
    after: value.slice(range.length),
  };

  return found;
};

// The entries of a pnpm-workspace.yaml's default catalog, one per line; `catalogs` is another key.
export const catalogLinesOf = (text: string): CatalogLine[] => {
  const found: CatalogLine[] = [];
  let isInside = false;

  for (const [index, line] of text
    .split('\n')
    .entries()) {
    if (/^[^\s#]/u.test(line)) {
      isInside = CATALOG_KEY.test(line);
    }

    const entry = isInside ? catalogLineOf(line, index) : null;

    if (entry !== null) {
      found.push(entry);
    }
  }

  return found;
};
