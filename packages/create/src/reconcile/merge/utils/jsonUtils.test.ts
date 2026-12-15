import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  filledWith,
  jsonObjectOf,
  listAt,
  mergedTextOf,
  objectAt,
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
