import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  filledWith,
  indentedAs,
  jsonEntriesOf,
  jsonObjectOf,
  listAt,
  mergedTextOf,
  objectAt,
  strippedTextOf,
} from './jsonUtils';

describe('jsonObjectOf', () => {
  it('reads an object', () => {
    const parsed = jsonObjectOf('{"a":1}', 'a.json');

    expect(parsed).toStrictEqual({ a: 1 });
  });

  it('refuses any other value, naming the file', () => {
    expect(() => {
      return jsonObjectOf('[]', 'a.json');
    }).toThrow(new TypeError('a.json must hold an object'));
  });

  it.each([
    '{ // a\n}',
    '{"a":1,}',
    '',
  ])('refuses %j, which is not plain JSON, naming the file', (text) => {
    expect(() => {
      return jsonObjectOf(text, 'a.json');
    }).toThrow(new SyntaxError('a.json must be plain JSON, with no comments or trailing commas', {
      cause: expect.any(SyntaxError),
    }));
  });
});

describe('objectAt', () => {
  it('reads the object under a key', () => {
    const field = objectAt({ a: { b: 1 } }, 'a', 'a.json');

    expect(field).toStrictEqual({ b: 1 });
  });

  it('reads an absent key as empty', () => {
    const field = objectAt({}, 'a', 'a.json');

    expect(field).toStrictEqual({});
  });

  it.each([
    null,
    [],
    'b',
  ])('refuses %j under the key', (value) => {
    expect(() => {
      return objectAt({ a: value }, 'a', 'a.json');
    }).toThrow(new TypeError('a in a.json must hold an object'));
  });
});

describe('listAt', () => {
  it('reads the list under a key', () => {
    const list = listAt({ a: [1] }, 'a', 'a.json');

    expect(list).toStrictEqual([1]);
  });

  it('reads an absent key as empty', () => {
    const list = listAt({}, 'a', 'a.json');

    expect(list).toStrictEqual([]);
  });

  it('refuses any other value under the key', () => {
    expect(() => {
      return listAt({ a: {} }, 'a', 'a.json');
    }).toThrow(new TypeError('a in a.json must hold a list'));
  });
});

describe('filledWith', () => {
  it('keeps their values in place and adds ours after them', () => {
    const filled = filledWith({
      b: 1,
      a: 2,
    }, {
      c: 3,
      a: 4,
    });
    const entries = Object.entries(filled);

    expect(entries).toStrictEqual([
      ['b', 1],
      ['a', 2],
      ['c', 3],
    ]);
  });
});

it.each([
  [
    'the file has',
    '{\n\t"a": 1\n}',
    '{\n\t"b": 2\n}\n',
  ],
  [
    'of two spaces where it has none',
    '{}',
    '{\n  "b": 2\n}\n',
  ],
])('writes with the indent %s', (_, text, expected) => {
  const written = indentedAs(text, { b: 2 });

  expect(written).toBe(expected);
});

describe('mergedTextOf', () => {
  it('keeps the bytes of a file that holds the same values in another order', () => {
    const text = mergedTextOf('{"b":1,"a":2}', {
      b: 1,
      a: 2,
    }, {
      a: 2,
      b: 1,
    });

    expect(text).toBe('{"b":1,"a":2}');
  });

  it('writes a changed value indented, with a last line break', () => {
    const text = mergedTextOf('{}', {}, { a: 1 });

    expect(text).toBe('{\n  "a": 1\n}\n');
  });
});

describe('strippedTextOf', () => {
  const SHAPE = { version: 1 };

  it('answers null where no more than the shape is left', () => {
    const emptied = strippedTextOf('text', { ours: 1 }, {}, SHAPE);
    const shaped = strippedTextOf('text', {
      version: 1,
      ours: 1,
    }, { version: 1 }, SHAPE);

    expect(emptied).toBeNull();
    expect(shaped).toBeNull();
  });

  it('answers the rest where it holds more, or another value under a key of the shape', () => {
    const more = strippedTextOf('text', { ours: 1 }, {
      version: 1,
      own: 1,
    }, SHAPE);
    const other = strippedTextOf('text', { ours: 1 }, { version: 2 }, SHAPE);

    expect(more).toBe('{\n  "version": 1,\n  "own": 1\n}\n');
    expect(other).toBe('{\n  "version": 2\n}\n');
  });

  it('keeps the text where nothing was taken out, the shape alone included', () => {
    const text = strippedTextOf('text', { version: 1 }, { version: 1 }, SHAPE);

    expect(text).toBe('text');
  });
});

describe('jsonEntriesOf', () => {
  it('reads each string with the keys down to it and its place inside the quotes', () => {
    const text = '{ "a" : "1", "b": { "c": { "d": "say \\"x\\": {" }, "e": [true] }, "f": 3, "g": "4" }';
    const entries = jsonEntriesOf(text);
    const read = entries
      .map(({ keys, range }) => {
        return `${keys.join(' ')} = ${range}`;
      });
    const placed = entries
      .map(({ start, end }) => {
        return text.slice(start - 1, end + 1);
      });

    expect(read).toStrictEqual([
      'a = 1',
      String.raw`b c d = say \"x\": {`,
      'g = 4',
    ]);

    expect(placed).toStrictEqual([
      '"1"',
      String.raw`"say \"x\": {"`,
      '"4"',
    ]);
  });

  it('reads a string that is under no key', () => {
    const entries = jsonEntriesOf('"a"');

    expect(entries).toStrictEqual([{
      keys: [''],
      range: 'a',
      start: 1,
      end: 2,
    }]);
  });
});
