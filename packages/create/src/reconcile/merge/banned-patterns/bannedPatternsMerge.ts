import {
  IMPORT_ANCHOR,
  LIST_GLOBALS,
  LIST_TOKENS,
  LOCAL_DIRECTIVE,
  PROJECT_LISTS,
  UTILS_NAMES,
} from './constants';

interface ProjectList {
  readonly start: number;
  readonly end: number;
  readonly text: string;
  // What the list reads from the rest of its file.
  readonly names: readonly string[];
}

const TOKEN = new RegExp(LIST_TOKENS.join('|'), 'gu');

// A bare backtick opens a template that reads a value: a name nothing declares.
const isName = (token: string): boolean => {
  return /^(?:[\p{ID_Start}_$]|`$)/u.test(token);
};

const namesIn = (tokens: readonly string[]): string[] => {
  return tokens
    .filter((token, index) => {
      const before = tokens[index - 1];
      const isKey = tokens[index + 1] === ':' && (before === '{' || before === ',');

      return isName(token) && before !== '.' && !isKey;
    });
};

// Null where the list is not one literal written where it is declared.
const listIn = (source: string, name: string): ProjectList | null => {
  const declaration = new RegExp(`^const ${name}\\b[^=\\n]*=\\s*\\[`, 'gmu');
  const openings = [...source.matchAll(declaration)];
  const [opening] = openings;
  const change = new RegExp(`\\b${name}(?:\\.\\w|\\[)`, 'gu');
  const changes = [...source.matchAll(change)];

  if (opening === undefined || openings.length > 1 || changes.length > 0) {
    return null;
  }

  const start = opening.index + opening[0].length - 1;
  const tokens: string[] = [];
  let depth = 0;

  for (const { 0: token, index } of source
    .slice(start)
    .matchAll(TOKEN)) {
    // A comment, a string or a regex, whose brackets are not the list's.
    if (token.length > 1 && !isName(token)) {
      continue;
    }

    tokens.push(token);

    if ('([{'.includes(token)) {
      depth += 1;
    }

    if (')]}'.includes(token)) {
      depth -= 1;
    }

    if (depth === 0) {
      const end = start + index + 1;
      const list: ProjectList = {
        start,
        end,
        text: source.slice(start, end),
        names: namesIn(tokens),
      };

      return source[end] === ';' ? list : null;
    }
  }

  return null;
};

const importsIn = (source: string): string[] => {
  const statements = [...source.matchAll(UTILS_NAMES)];

  return statements
    .flatMap(({ 0: names }) => {
      return names.split(/[\s,]/u);
    });
};

// Ours, with the project's two lists; null where a list would lose something on the way.
export const bannedPatternsMerge = (world: string, tree: string): string | null => {
  const current = world.replaceAll('\r\n', '\n');
  const imported = importsIn(tree);
  const importable = new Set([...imported, 'directive']);
  const theirImports = importsIn(current);
  const theirNames = current.includes(LOCAL_DIRECTIVE) ? [...theirImports, 'directive'] : theirImports;

  const isCarried = (name: string): boolean => {
    return LIST_GLOBALS.includes(name) || (importable.has(name) && theirNames.includes(name));
  };

  let merged = tree;
  let isDirectiveRead = false;

  for (const name of PROJECT_LISTS) {
    const theirs = listIn(current, name);
    const ours = listIn(merged, name);

    if (theirs === null || ours === null || !theirs.names.every(isCarried)) {
      return null;
    }

    merged = `${merged.slice(0, ours.start)}${theirs.text}${merged.slice(ours.end)}`;
    isDirectiveRead ||= theirs.names.includes('directive');
  }

  if (isDirectiveRead && !imported.includes('directive')) {
    merged = merged.replace(IMPORT_ANCHOR, `${IMPORT_ANCHOR}  directive,\n`);
  }

  return world.includes('\r\n') ? merged.replaceAll('\n', '\r\n') : merged;
};
