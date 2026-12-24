import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  closeOf,
  listItemsOf,
  unquoted,
  withListItems,
} from './listUtils';

describe('unquoted', () => {
  it.each([
    ['"a"', 'a'],
    ["'a'", 'a'],
    ['a', 'a'],
    ['"a\'', '"a\''],
    ['a "b"', 'a "b"'],
    ['"a" b', '"a" b'],
  ])('reads %s as %s', (text, expected) => {
    const read = unquoted(text);

    expect(read).toBe(expected);
  });
});

describe('listItemsOf', () => {
  it('reads each item of the list, past comments, marks inside strings and nested lists', () => {
    const text = 'x = ["a]", \'b, c\', # "no"\n  bare#word, [ "deep" ], "c\\"d"]';
    const items = listItemsOf(text, 4, 'bunfig.toml');

    expect(items).toStrictEqual([
      'a]',
      'b, c',
      'bare#word',
      String.raw`c\"d`,
    ]);
  });

  it('refuses a list that never closes', () => {
    const read = (): string[] => {
      return listItemsOf('["a"', 0, 'bunfig.toml');
    };

    expect(read).toThrow(new SyntaxError('bunfig.toml opens a list it never closes'));
  });
});

describe('closeOf', () => {
  it('finds the mark that closes the first', () => {
    const text = '{ a = { b = "}" } } # }';
    const close = closeOf(text, 0, 'bunfig.toml');

    expect(close).toBe(18);
  });
});

describe('withListItems', () => {
  it.each([
    [
      'a list on one line',
      '["a"] # c',
      '["a", "x", "y"] # c',
    ],
    [
      'a list with room inside',
      '[ "a" ]',
      '[ "a", "x", "y" ]',
    ],
    [
      'a list that ends in a comma',
      '["a",]',
      '["a", "x", "y"]',
    ],
    [
      'an empty list',
      '[]',
      '["x", "y"]',
    ],
    [
      'a list a line each',
      '[\n    "a", # ]\n    "b" # c\n]',
      '[\n    "a", # ]\n    "b", # c\n    "x",\n    "y",\n]',
    ],
    [
      'an empty list over two lines',
      '[\n]',
      '[\n  "x",\n  "y",\n]',
    ],
    [
      'a list closed on its last item\'s line',
      '[\n  "a"]\n',
      '[\n  "a", "x", "y"]\n',
    ],
    [
      'a list that has one',
      '["x"]',
      '["x", "y"]',
    ],
    [
      'a list that has them all',
      "['y', x]",
      "['y', x]",
    ],
  ])('adds what it lacks to %s', (_name, text, expected) => {
    const added = withListItems(text, 0, ['x', 'y'], 'bunfig.toml');

    expect(added).toBe(expected);
  });

  it('keeps the depth of the line the list opens on', () => {
    const text = '  list: [\n  ]\n';
    const open = text.indexOf('[');
    const added = withListItems(text, open, ['x'], '.yarnrc.yml');

    expect(added).toBe('  list: [\n    "x",\n  ]\n');
  });
});
