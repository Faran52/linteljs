import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  type Sources,
  sourcesOf,
  type Trust,
} from './bindingUtils';
import { applied } from './editUtils';
import { filledOnce } from './inlineUtils';
import { parse, referencesIn } from './sourceUtils';
import { settled } from './stepUtils';

interface Filled {
  passes: string[][];
  text: string;
}

const NO_TRUST: Trust = {
  plainData: [],
  pureCalls: [],
};

const NAMES = [
  'C',
  'k',
  'm',
  's',
  'T',
  'v',
];

const BASE = [
  `import { ${NAMES.join(', ')} } from './p';`,
  '',
  'interface P extends T {',
  '}',
  'y = [v, f(v)];',
  '{',
  '  const h = s();',
  '}',
  'q = k();',
  'z = m.a;',
  'w = <C></C>;',
  '',
].join('\n');

const OPTION = [
  'export interface T {',
  '  a: 1;',
  '}',
  'export const v = 1;',
  'export const s = () => {',
  '  log();',
  '};',
  'export const k = () => 5;',
  'export const m = { a: 2 };',
  'export const C = () => <hr />;',
  '',
].join('\n');

const sourcesFor = (base: string): Sources => {
  return sourcesOf(base, { './p': OPTION }, {}, NO_TRUST);
};

const stepOf = (text: string, sources: Sources): string | undefined => {
  const file = parse(text);
  const edits = filledOnce(text, file, sources);

  return edits === undefined ? undefined : applied(text, edits);
};

// The names a rewrite took a read of away.
const goneIn = (text: string, next: string): string[] => {
  const before = parse(text);
  const after = parse(next);

  return NAMES
    .filter((name) => {
      return referencesIn(after, name).length < referencesIn(before, name).length;
    });
};

// The names each pass of `settled` took a read of away, so a fill that never ends is refused, not looped on.
const passesOf = (sources: Sources): Filled => {
  const passes: string[][] = [];
  const start = parse(sources.body);

  const { text } = settled(start, (current, file) => {
    return filledOnce(current, file, sources);
  }, (before, edits) => {
    const next = applied(before, edits);
    const gone = goneIn(before, next);

    passes.push(gone);
  });
  const filled: Filled = {
    passes,
    text,
  };

  return filled;
};

describe('filledOnce', () => {
  it('fills by rank, one read per statement a pass, a type alone', () => {
    const sources = sourcesFor(BASE);
    const { passes, text } = passesOf(sources);

    expect(passes).toStrictEqual([
      [
        'C',
        'k',
        'm',
        's',
        'v',
      ],
      ['T'],
      ['v'],
    ]);

    expect(text).toBe('interface P {\n  a: 1;\n}\ny = [1, f(1)];\n{\n  log();\n}\nq = 5;\nz = 2;\nw = <hr />;\n');
  });

  it.each([
    [
      'a type read as a type',
      'let y: T;\n',
      'export type T = 1;\n',
      'let y: 1;\n',
    ],
    [
      'an interface an interface extends',
      'interface P extends T {}\n',
      'export interface T {}\n',
      'interface P {}\n',
    ],
    [
      'a class a class extends',
      'class P extends T {}\n',
      'export class T {}\n',
      'class P {}\n',
    ],
  ])('fills %s', (_name, body, option, expected) => {
    const sources = sourcesOf(`import { T } from './p';\n\n${body}`, { './p': option }, {}, NO_TRUST);
    const next = stepOf(sources.body, sources);

    expect(next).toBe(expected);
  });

  it('answers undefined when no parameter binding is read', () => {
    const sources = sourcesFor('import { v } from \'./p\';\n\ny = { v: 1 }.v;\n');
    const next = stepOf(sources.body, sources);

    expect(next).toBeUndefined();
  });

  it('leaves a read of a name the text binds again, which is not the parameter binding', () => {
    const sources = sourcesFor('import { v } from \'./p\';\n\ny = (v: number) => v;\n');
    const next = stepOf(sources.body, sources);

    expect(next).toBeUndefined();
  });

  it.each([
    [
      'a case at the top level, alone in its pass',
      'y = v;\ns();\n',
      [['s'], ['v']],
    ],
    [
      'a case as a statement, after an expression',
      's();\nz = m.a;\n',
      [['m'], ['s']],
    ],
    [
      'a case in a block, with the others',
      '{\n  s();\n}\nz = m.a;\n',
      [['m', 's']],
    ],
    [
      'the argument of a call, after a member of its statement',
      'y = f(v, m.a);\n',
      [['m'], ['v']],
    ],
    [
      'a call read as a value, in turn with a member of its statement',
      'z = [k(), m.a];\n',
      [['k'], ['m']],
    ],
    [
      'an argument of a case, with the others',
      'f(v);\nz = m.a;\n',
      [['m', 'v']],
    ],
  ])('fills %s', (_name, body, expected) => {
    const sources = sourcesFor(`import { ${NAMES.join(', ')} } from './p';\n\n${body}`);
    const { passes } = passesOf(sources);

    expect(passes).toStrictEqual(expected);
  });
});
