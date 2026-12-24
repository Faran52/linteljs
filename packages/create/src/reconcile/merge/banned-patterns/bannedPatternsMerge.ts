import {
  LIST_GLOBALS,
  LIST_TOKENS,
  LOCAL_DIRECTIVE,
  PROJECT_LISTS,
} from './constants';

interface ProjectList {
  readonly start: number;
  readonly end: number;
  readonly text: string;
  // What the list reads from the rest of its file.
  readonly names: readonly string[];
}

const TOKEN = new RegExp(LIST_TOKENS.join('|'), 'gu');

const UTILS_IMPORT = /^import \{(?<names>[^}]*)\} from ["']\.\/utils\/bannedPatternsUtils\.ts["'];?$/mu;

const IMPORT_ANCHOR = '  checkBanned,\n';

// A template that reads a value counts as a name nothing declares.
const isName = (token: string): boolean => {
  return /^[\w$]/u.test(token) ? !/^\d/u.test(token) : token.startsWith('`') && token.includes('${');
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
  const isChangedLater = new RegExp(`\\b${name}(?:\\.\\w|\\[)`, 'u').test(source);

  if (opening === undefined || openings.length > 1 || isChangedLater) {
    return null;
  }

  const start = opening.index + opening[0].length - 1;
  const tokens: string[] = [];
  let depth = 0;

  for (const { 0: token, index } of source
    .slice(start)
    .matchAll(TOKEN)) {
    if (/^\/[/*]/u.test(token)) {
      continue;
    }

    tokens.push(token);

    if (/^[([{]$/u.test(token)) {
      depth += 1;
    }

    if (/^[)\]}]$/u.test(token)) {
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
  const names = UTILS_IMPORT.exec(source)?.groups?.['names'];

  return names === undefined ? [] : names.split(/[\s,]+/u);
};

// Ours, with the project's two lists; null where a list would lose something on the way.
export const bannedPatternsMerge = (world: string, tree: string): string | null => {
  const current = world.replaceAll('\r\n', '\n');
  const imported = importsIn(tree);
  const importable = new Set([...imported, 'directive']);
  const theirNames = importsIn(current);

  const isCarried = (name: string): boolean => {
    const isTheirs = theirNames.includes(name) || (name === 'directive' && current.includes(LOCAL_DIRECTIVE));

    return LIST_GLOBALS.includes(name) || (importable.has(name) && isTheirs);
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
