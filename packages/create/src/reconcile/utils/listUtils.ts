interface Bracketed {
  items: string[];
  close: number;
  // Where the last token before the close ends, and whether a comma must follow it before another item.
  end: number;
  needsComma: boolean;
}

// A quoted string, a comment, a mark, or a bare word, which a `#` inside does not end.
const TOKEN = /"(?:\\.|[^"\\])*"|'[^']*'|#.*|[,[\]{}]|[^\s"'#,[\]{}][^\s"',[\]{}]*/gu;

const stepOf = (token: string): number => {
  if (token === '[' || token === '{') {
    return 1;
  }

  return token === ']' || token === '}' ? -1 : 0;
};

export const unquoted = (text: string): string => {
  return /^(?<quote>["']).*\k<quote>$/u.test(text) ? text.slice(1, -1) : text;
};

const bracketedOf = (text: string, open: number, path: string): Bracketed => {
  const items: string[] = [];
  let depth = 0;
  let end = open;

  for (const { 0: token, index } of text
    .slice(open)
    .matchAll(TOKEN)) {
    if (token.startsWith('#')) {
      continue;
    }

    depth += stepOf(token);

    if (depth === 0) {
      const lastMark = text.charAt(end - 1);
      const bracketed: Bracketed = {
        items,
        close: open + index,
        end,
        needsComma: !/[,[]/u.test(lastMark),
      };

      return bracketed;
    }

    if (depth === 1 && !/^[,[\]{}]/u.test(token)) {
      items.push(unquoted(token));
    }

    end = open + index + token.length;
  }

  throw new SyntaxError(`${path} opens a list it never closes`);
};

// Of a list or a table in braces.
export const closeOf = (text: string, open: number, path: string): number => {
  return bracketedOf(text, open, path).close;
};

export const listItemsOf = (text: string, open: number, path: string): string[] => {
  return bracketedOf(text, open, path).items;
};

// Adds the items the bracketed list at `open` lacks, a TOML array or a YAML flow list, as it is laid out: a line each
// where its last item ends a line, else beside it.
export const withListItems = (text: string, open: number, items: readonly string[], path: string): string => {
  const {
    items: own,
    close,
    end,
    needsComma,
  } = bracketedOf(text, open, path);
  const missing = items
    .filter((item) => {
      return !own.includes(item);
    })
    .map((item) => {
      return `"${item}"`;
    });

  if (missing.length === 0) {
    return text;
  }

  const before = text.slice(0, end);
  const isClosedOnLine = !text
    .slice(end, close)
    .includes('\n');

  if (isClosedOnLine) {
    const lead = own.length === 0 ? '' : ' ';
    const added = missing.join(', ');

    return `${before}${needsComma ? ',' : ''}${lead}${added}${text.slice(end)}`;
  }

  const lineEnd = text.indexOf('\n', end);
  const lineStart = before.lastIndexOf('\n') + 1;
  const lastLine = before.slice(lineStart);
  const indent = lastLine.slice(0, lastLine.length - lastLine.trimStart().length);
  const depth = lineStart > open ? indent : `${indent}  `;
  const added = missing
    .map((item) => {
      return `\n${depth}${item},`;
    })
    .join('');

  return `${before}${needsComma ? ',' : ''}${text.slice(end, lineEnd)}${added}${text.slice(lineEnd)}`;
};
