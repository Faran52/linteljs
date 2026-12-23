import {
  closeOf,
  listItemsOf,
  unquoted,
  withListItems,
} from '../../utils/listUtils';

// A table's header, or one key and its value.
interface Statement {
  table: string;
  // Dotted from the file's root, so `[install]` over `x` and a bare `install.x` read the same.
  path: string;
  line: string;
  value: number;
  end: number;
}

const HEADER = /^\s*\[{1,2}(?<name>[^[\]=,]+)\]{1,2}\s*(?:#.*)?$/u;

const ASSIGNMENT = /^(?<left>\s*(?<key>[^\s=#[\]][^=#]*)=\s*)\S/u;

const pathOf = (name: string): string => {
  return name
    .split('.')
    .map((segment) => {
      const text = segment.trim();

      return unquoted(text);
    })
    .join('.');
};

const lineEndOf = (text: string, from: number): number => {
  const end = text.indexOf('\n', from);

  return end === -1 ? text.length : end;
};

const statementsOf = (text: string, path: string): Statement[] => {
  const statements: Statement[] = [];
  let table = '';
  let at = 0;

  while (at < text.length) {
    const lineEnd = lineEndOf(text, at);
    const line = text.slice(at, lineEnd);
    const name = HEADER.exec(line)?.groups?.['name'];
    const { left = '', key } = ASSIGNMENT.exec(line)?.groups ?? {};
    let end = lineEnd;

    if (name !== undefined) {
      table = pathOf(name);

      statements.push({
        table,
        path: table,
        line,
        value: lineEnd,
        end,
      });
    }
    else if (key !== undefined) {
      const value = at + left.length;
      const isBracketed = text[value] === '[' || text[value] === '{';

      const valueEnd = isBracketed ? closeOf(text, value, path) : value;

      end = lineEndOf(text, valueEnd);

      const dotted = table === '' ? key : `${table}.${key}`;

      statements.push({
        table,
        path: pathOf(dotted),
        line: text.slice(at, end),
        value,
        end,
      });
    }

    at = end + 1;
  }

  return statements;
};

const withLineAfter = (text: string, end: number, line: string): string => {
  return `${text.slice(0, end)}\n${line}${text.slice(end)}`;
};

// TOML lets a table be opened once, so a key joins the table in the spelling the file opened it with.
const withStatement = (text: string, tree: string, ours: Statement, path: string): string => {
  const { table, line } = ours;
  const theirs = statementsOf(text, path);
  const held = theirs
    .find((statement) => {
      return statement.path === ours.path;
    });

  if (held !== undefined) {
    if (text[held.value] !== '[' || tree[ours.value] !== '[') {
      return text;
    }

    const items = listItemsOf(tree, ours.value, path);

    return withListItems(text, held.value, items, path);
  }

  const under = theirs
    .findLast((statement) => {
      return statement.table === table;
    });

  if (under !== undefined) {
    return withLineAfter(text, under.end, line);
  }

  const inline = theirs
    .find((statement) => {
      return statement.path === table;
    });

  if (inline !== undefined) {
    throw new TypeError(`${path} keeps ${table} in braces: write it as a [${table}] table, and run this again`);
  }

  const dotted = theirs
    .findLast((statement) => {
      return statement.table === '' && statement.path.startsWith(`${table}.`);
    });

  if (dotted !== undefined) {
    return withLineAfter(text, dotted.end, `${table}.${line}`);
  }

  const above = text.trimEnd();

  return `${above}${above === '' ? '' : '\n\n'}[${table}]\n${line}\n`;
};

// Each key and value the project wrote stays as it is written; the keys and list entries it lacks join them.
export const bunfigMerge = (world: string, tree: string, path: string): string => {
  return statementsOf(tree, path)
    .filter((statement) => {
      return statement.path !== statement.table;
    })
    .reduce((text, statement) => {
      return withStatement(text, tree, statement, path);
    }, world);
};
