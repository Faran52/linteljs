import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  blockOf,
  contentOf,
  inserted,
  linesOf,
  shifted,
} from './yamlBlockUtils';

describe('blockOf', () => {
  it('opens an entry at each key of the first depth, and keeps every line in one place', () => {
    const lines = [
      '# lead',
      '',
      "'a:b': 1 # beside",
      '',
      '# of the next',
      'list: &shared',
      '- x',
      'map:',
      '  deep: 1',
      '? odd',
    ];
    const block = blockOf(lines);

    expect(block).toStrictEqual({
      lead: ['# lead', ''],
      entries: [
        {
          key: 'a:b',
          value: '1',
          head: "'a:b': 1 # beside",
          below: ['', '# of the next'],
        },
        {
          key: 'list',
          value: '&shared',
          head: 'list: &shared',
          below: ['- x'],
        },
        {
          key: 'map',
          value: '',
          head: 'map:',
          below: ['  deep: 1', '? odd'],
        },
      ],
      isList: false,
      indent: 0,
    });
  });

  it('reads the items of a list by their value', () => {
    const block = blockOf([
      "  - 'npm:a' # mine",
      '',
      '  - b',
    ]);

    expect(block).toStrictEqual({
      lead: [],
      entries: [
        {
          key: 'npm:a',
          value: "'npm:a'",
          head: "  - 'npm:a' # mine",
          below: [''],
        },
        {
          key: 'b',
          value: 'b',
          head: '  - b',
          below: [],
        },
      ],
      isList: true,
      indent: 2,
    });
  });

  it('reads no entry where nothing is said', () => {
    const block = blockOf(['', '# none']);

    expect(block).toStrictEqual({
      lead: ['', '# none'],
      entries: [],
      isList: false,
      indent: 0,
    });
  });
});

describe('linesOf and contentOf', () => {
  const ENTRY = {
    key: 'a',
    value: '',
    head: 'a:',
    below: [
      '  b: 1',
      '',
      '  # c',
    ],
  };

  it('gives every line of an entry', () => {
    const lines = linesOf(ENTRY);

    expect(lines).toStrictEqual(['a:', ...ENTRY.below]);
  });

  it('gives an entry without its blank lines and comments', () => {
    const lines = contentOf(ENTRY);

    expect(lines).toStrictEqual(['a:', '  b: 1']);
  });
});

describe('shifted', () => {
  it('moves every line from one depth to another', () => {
    const lines = shifted(['  a:', '    b: 1'], 2, 4);

    expect(lines).toStrictEqual(['    a:', '      b: 1']);
  });
});

describe('inserted', () => {
  it('adds after the last line that says something', () => {
    const lines = inserted([
      'a: 1',
      '',
      '# next',
    ], ['b: 2']);

    expect(lines).toStrictEqual([
      'a: 1',
      'b: 2',
      '',
      '# next',
    ]);
  });
});
