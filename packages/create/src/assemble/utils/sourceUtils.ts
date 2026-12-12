import { quote } from './quoteUtils';

// The emitted `@stylistic/max-len`.
const MAX_LINE = 120;

const IDENTIFIER = /^[$A-Z_a-z][\w$]*$/u;

export const indentOf = (level: number): string => {
  return '  '.repeat(level);
};

export const arrayLiteral = (key: string, values: string[], level = 1): string => {
  const inline = `[${values
    .map(quote)
    .join(', ')}]`;

  // Three or more break, as `@linteljs/array-newline` has them.
  if (values.length <= 2 && `${indentOf(level)}${key}: ${inline},`.length <= MAX_LINE) {
    return inline;
  }

  const entries = values
    .map((value) => {
      return `${indentOf(level + 1)}${quote(value)},`;
    });

  return `[\n${entries.join('\n')}\n${indentOf(level)}]`;
};

// Keys are quoted all or none, as `quote-props` has them.
export const objectLiteral = (entries: [string, string][], level: number): string => {
  const bare = entries
    .every(([key]) => {
      return IDENTIFIER.test(key);
    });
  const inner = entries
    .map(([key, value]) => {
      return `${indentOf(level + 1)}${bare ? key : quote(key)}: ${quote(value)},`;
    })
    .join('\n');

  return `{\n${inner}\n${indentOf(level)}}`;
};

// Each row is an option name and its value as source text.
export const configSource = (rows: readonly (readonly [string, string])[]): string => {
  const options = rows
    .map(([key, value]) => {
      return `${indentOf(1)}${key}: ${value},`;
    })
    .join('\n');

  // import/no-anonymous-default-export reports a bare array.
  const source = [
    "import { linteljs } from '@linteljs/eslint-config';",
    '',
    `const config = await linteljs({\n${options}\n});`,
    '',
    'export default config;',
    '',
  ].join('\n');

  return source;
};
