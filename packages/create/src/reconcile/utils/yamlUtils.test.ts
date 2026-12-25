import {
  describe,
  expect,
  it,
} from 'vitest';
import { YAMLParseError } from 'yaml';

import { type RangeEntry } from '../types';

import { yamlEntriesOf } from './yamlUtils';

const PATH = 'pnpm-workspace.yaml';

const rangesIn = (text: string): string[] => {
  return yamlEntriesOf(text, PATH)
    .map(({ keys, range }) => {
      return `${keys.join(' ')} = ${range}`;
    });
};

// Each value written over with X.
const markedIn = (text: string): string => {
  return yamlEntriesOf(text, PATH)
    .toSorted((left, right) => {
      return right.start - left.start;
    })
    .reduce((marked, { start, end }) => {
      return `${marked.slice(0, start)}X${marked.slice(end)}`;
    }, text);
};

describe('yamlEntriesOf', () => {
  it('reads the values of a block and of one in braces, with the keys down to each', () => {
    const lines = [
      'packages: ["apps/*"]',
      'catalog: # shared',
      "  '@linteljs/eslint-config': \"^1.0.0\"",
      '  empty: # none',
      '  typescript: 5.10 # why',
      'catalogs: { old: { react: ^18.0.0, "zod" },',
      '  next: { react: ^19.0.0 } }',
      '',
    ];
    const text = lines.join('\n');
    const ranges = rangesIn(text);

    expect(ranges).toStrictEqual([
      'catalog @linteljs/eslint-config = ^1.0.0',
      'catalog typescript = 5.10',
      'catalogs old react = ^18.0.0',
      'catalogs next react = ^19.0.0',
    ]);
  });

  it.each([
    ["a: '^5.9.3'   # keep\r\n", "a: 'X'   # keep\r\n"],
    ['a : "^5.9.3"\n', 'a : "X"\n'],
    ["a: it's\n", 'a: X\n'],
    ['a:\n  ^5.9.3\n', 'a:\n  X\n'],
    ['a: ^5 ||\n  ^6 # both\n', 'a: X # both\n'],
    ['a: >-\n  ^5.9.3\nb: ^1\n', 'a: X\nb: X\n'],
    ['a: !!str ^5.9.3\n', 'a: !!str X\n'],
    ['{a: ^5.9.3,"b":\'^1\'}', '{a: X,"b":\'X\'}'],
  ])('finds the place of the value in %j', (text, expected) => {
    const marked = markedIn(text);

    expect(marked).toBe(expected);
  });

  it('reads an alias as what it names, and replaces the alias', () => {
    const text = 'ts: &ts "^5.9.3"\ncatalog:\n  typescript: *ts # shared\n';
    const ranges = rangesIn(text);
    const marked = markedIn(text);

    expect(ranges).toStrictEqual(['ts = ^5.9.3', 'catalog typescript = ^5.9.3']);
    expect(marked).toBe('ts: &ts "X"\ncatalog:\n  typescript: X # shared\n');
  });

  it('reads a map an alias names in the place it stands', () => {
    const text = 'catalog: &shared\n  react: ^18.0.0\ncatalogs:\n  old: *shared\n';
    const [own, shared] = yamlEntriesOf(text, PATH);

    expect(shared).toStrictEqual({
      ...own,
      keys: [
        'catalogs',
        'old',
        'react',
      ],
    });
  });

  it('reads what a merge key brings in, under what the map says itself and the first map named', () => {
    const base = 'one: &one { a: 1, b: 1, c: 1 }\ntwo: &two { b: 2, c: 2, d: 2 }\n';
    const own = [
      'catalog a = 1',
      'catalog b = 1',
      'catalog c = 3',
      'catalog d = 2',
    ];
    const read = [
      'catalog:\n  c: 3\n  <<: [*one, *two]\n',
      'catalog:\n  <<: *one\n  <<: *two\n  c: 3\n',
    ]
      .map((text) => {
        return rangesIn(`${base}${text}`)
          .filter((line) => {
            return line.startsWith('catalog');
          })
          .toSorted((left, right) => {
            return left.localeCompare(right, 'en');
          });
      });

    expect(read).toStrictEqual([own, own]);
  });

  it('reads none in an empty file', () => {
    const entries = yamlEntriesOf('', PATH);

    expect(entries).toStrictEqual([]);
  });

  it('refuses a file that is not YAML by its name, and says where', () => {
    const read = (): RangeEntry[] => {
      return yamlEntriesOf('catalog:\n  a: ^5\n b: ^6\n', PATH);
    };

    const message = 'pnpm-workspace.yaml is not valid YAML: All mapping items must start at the same column at line 3, '
      + 'column 1';

    expect(read).toThrow(new SyntaxError(message, { cause: expect.any(YAMLParseError) }));
  });
});
