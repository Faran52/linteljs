import { expect, it } from 'vitest';

import {
  catalogLinesOf,
  type EntryLine,
  entryLinesOf,
  movedLineOf,
} from './catalogUtils';

const rangesIn = (text: string): string[][] => {
  return catalogLinesOf(text)
    .map(({ name, range }) => {
      const entry = [name, range];

      return entry;
    });
};

it('splits an entry around its range, so the line can be put back together', () => {
  const text = "catalog:\n  'eslint' : '^9.0.0'  # held\n";
  const lines = catalogLinesOf(text);
  const expected: EntryLine[] = [{
    index: 1,
    name: 'eslint',
    range: "'^9.0.0'",
    before: "  'eslint' : ",
    after: '  # held',
  }];

  expect(lines).toStrictEqual(expected);
});

it('reads every quoting, past comments, blank lines, an entry with no range and a line above the first key', () => {
  const text = [
    '  above: ^1.0.0',
    'catalog: # shared',
    "  '@linteljs/eslint-config': \"^1.0.0\"",
    '',
    '# a note at the margin',
    '  # a note: in the block',
    '  #react: ^18.0.0',
    '  empty: # none',
    '  jiti: ^2.0.0 # why',
    '  "typescript": ~5.9.0\r',
    '',
  ].join('\n');
  const ranges = rangesIn(text);

  expect(ranges).toStrictEqual([
    ['@linteljs/eslint-config', '"^1.0.0"'],
    ['jiti', '^2.0.0'],
    ['typescript', '~5.9.0'],
  ]);
});

it('reads a quoted key, and neither a named catalog nor any other block', () => {
  const text = [
    'my-catalog:',
    '  eslint: ^6.0.0',
    'catalogs:',
    '  legacy:',
    '    eslint: ^8.0.0',
    "'catalog':",
    '  eslint: ^9.0.0',
    'overrides:',
    '  eslint: ^7.0.0',
  ].join('\n');
  const ranges = rangesIn(text);

  expect(ranges).toStrictEqual([['eslint', '^9.0.0']]);
});

it('reads another block, and writes a line back with another range in its quotes', () => {
  const text = "catalog:\n  zod: ^3.0.0\noverrides:\n  typescript: '5.9.3' # held\n";
  const lines = entryLinesOf(text, 'overrides')
    .map((line) => {
      return movedLineOf(line, '~6.0.3');
    });

  expect(lines).toStrictEqual(["  typescript: '~6.0.3' # held"]);
});
