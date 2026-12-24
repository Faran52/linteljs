import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  arrayLiteral,
  configSource,
  indentOf,
  objectLiteral,
} from './sourceUtils';

describe('indentOf', () => {
  it('indents two spaces a level', () => {
    const indent = indentOf(2);

    expect(indent).toBe('    ');
  });
});

describe('arrayLiteral', () => {
  it('keeps two short values on one line', () => {
    const literal = arrayLiteral('ignores', ['a', 'b']);

    expect(literal).toBe("['a', 'b']");
  });

  it('breaks three values one per line', () => {
    const literal = arrayLiteral('ignores', [
      'a',
      'b',
      'c',
    ]);

    expect(literal).toBe("[\n    'a',\n    'b',\n    'c',\n  ]");
  });

  it('breaks two values that would pass the line length', () => {
    const long = 'x'.repeat(110);
    const literal = arrayLiteral('ignores', [long, 'b'], 0);

    expect(literal).toBe(`[\n  '${long}',\n  'b',\n]`);
  });

  it('keeps a value that ends exactly at the line length inline', () => {
    const value = 'x'.repeat(104);
    const literal = arrayLiteral('ignores', [value]);

    expect(literal).toBe(`['${value}']`);
  });
});

describe('objectLiteral', () => {
  it('leaves identifier keys bare', () => {
    const literal = objectLiteral([['entryPoint', './a.css']], 0);

    expect(literal).toBe("{\n  entryPoint: './a.css',\n}");
  });

  it('quotes every key once one is not an identifier', () => {
    const literal = objectLiteral([['entryPoint', 'a'], ['data-theme', 'b']], 0);

    expect(literal).toBe("{\n  'entryPoint': 'a',\n  'data-theme': 'b',\n}");
  });
});

describe('configSource', () => {
  it('writes each row as an option of the linteljs call', () => {
    const source = configSource([['root', 'import.meta.dirname'], ['ignores', "['dist']"]]);
    const expected = [
      "import { linteljs } from '@linteljs/eslint-config';",
      '',
      'const config = await linteljs({',
      '  root: import.meta.dirname,',
      "  ignores: ['dist'],",
      '});',
      '',
      'export default config;',
      '',
    ].join('\n');

    expect(source).toBe(expected);
  });
});
