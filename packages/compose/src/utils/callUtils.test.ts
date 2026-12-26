import ts from 'typescript';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { sourcesOf, type Trust } from './bindingUtils';
import {
  arrowOf,
  captureCheck,
  effectCheck,
  exportedValue,
  inlineCall,
  inlineMember,
  inlineValue,
  kindOf,
  type Passed,
  returnedOf,
  substitutions,
} from './callUtils';
import { applied, plain } from './editUtils';
import { type Proof } from './effectUtils';
import { scopeOf } from './scopeUtils';
import {
  collect,
  expressionOf,
  parse,
  referencesIn,
} from './sourceUtils';

interface Called {
  checker: ts.TypeChecker;
  arrow: ts.ArrowFunction;
  returned: ts.Expression;
}

const NO_TRUST: Trust = {
  plainData: [],
  pureCalls: [],
};

// The first read of `x` in a body filled from an option module, by the rule its position asks for.
const inlined = (body: string, option: string): string => {
  const sources = sourcesOf(`import { x } from './p';\n\n${body}`, { './p': option }, {}, NO_TRUST);
  const file = parse(sources.body);
  const checker = scopeOf(file, sources.modules, sources.held);
  const [local] = referencesIn(file, 'x');

  if (local === undefined) {
    throw new Error(`No x in ${body}`);
  }

  const { parent } = local;

  if (ts.isPropertyAccessExpression(parent)) {
    const edits = inlineMember(sources.body, sources, local, parent, checker);

    return applied(sources.body, edits);
  }

  const edits = ts.isCallExpression(parent)
    ? inlineCall(sources.body, sources, local, parent, checker)
    : inlineValue(sources.body, sources, local, checker);

  return applied(sources.body, edits);
};

const table = (members: string): string => {
  return `export const x = { ${members} };\n`;
};

describe('inlineMember', () => {
  it.each([
    [
      'y = x.again(a);',
      table('again: (n: number) => [1].map((n) => n)'),
      'y = [1].map((n) => n);',
    ],
    [
      'y = x.size;',
      table('size: 4'),
      'y = 4;',
    ],
    [
      'y = x.size;',
      'export const x = ({ size: 4 }) satisfies T;\n',
      'y = 4;',
    ],
    [
      'y = x.size;',
      table('size'),
      'y = size;',
    ],
    [
      'y = x.size;',
      table('size: 1, size: 2'),
      'y = 2;',
    ],
    [
      'y = x.size;',
      table('\'size\': 1, 2: 0'),
      'y = 1;',
    ],
    [
      'y = x.size;',
      table('...other, size: 1, [\'n\']: 2'),
      'y = 1;',
    ],
    [
      'y = x.size * 2;',
      table('size: 1 + 2'),
      'y = (1 + 2) * 2;',
    ],
    [
      'y = x.double(a + 1);',
      table('double: (n: number) => n * 2'),
      'y = (a + 1) * 2;',
    ],
    [
      'y = x.double(a);',
      table('double: (n: number) => {\n  return n * 2;\n}'),
      'y = a * 2;',
    ],
    [
      'y = x.same(n);',
      table('same: (n: number) => n'),
      'y = n;',
    ],
    [
      'y = x.zero(a);',
      table('zero: () => 0'),
      'y = 0;',
    ],
    [
      'y = x.make();',
      table('make: () => ({ a: 1 })'),
      'y = { a: 1 };',
    ],
    [
      'y = x.wrap(f());',
      table('wrap: (n: number) => [n]'),
      'y = [f()];',
    ],
    [
      'run = () => {\n    return x.table;\n};',
      'export const x = {\n  table: {\n    a: 1,\n  },\n};\n',
      'run = () => {\n    return {\n      a: 1,\n    };\n};',
    ],
    [
      'run = () => {\n    return x.text;\n};',
      'export const x = {\n  text: {\n    t: `a\n  b`,\n  },\n};\n',
      'run = () => {\n    return {\n      t: `a\n  b`,\n    };\n};',
    ],
    [
      'y = x.make(b);',
      'export const x = {\n  make: (n: number) => ({\n    a: n,\n  }),\n};\n',
      'y = {\n  a: b,\n};',
    ],
    [
      'y = x.same(f());',
      table('same: (n: number) => n'),
      'y = f();',
    ],
    [
      'y = x.pick(f());',
      table('pick: (n: number) => (n ? 1 : 2)'),
      'y = f() ? 1 : 2;',
    ],
    [
      'y = x.both(f());',
      table('both: (n: number) => n && a'),
      'y = f() && a;',
    ],
    [
      'y = x.pair(f(), g());',
      table('pair: (a: number, b: number) => [a, b]'),
      'y = [f(), g()];',
    ],
    [
      'y = x.pair(f(), a);',
      table('pair: (m: number, n: number) => [n, n, m]'),
      'y = [a, a, f()];',
    ],
  ])('fills %s from %j', (body, option, expected) => {
    const written = inlined(body, option);

    expect(written).toBe(expected);
  });

  it.each([
    [
      'y = x.size;',
      'export const x = 4;\n',
      /must be an object literal/u,
    ],
    [
      'y = x.size;',
      'export interface x {}\n',
      /must be an object literal/u,
    ],
    [
      'y = x.gone;',
      table('size: 4'),
      /The option's "x" has no member "gone"/u,
    ],
    [
      'y = x.size;',
      table('size() {}'),
      /The option's "x" may give "size" through a spread, a computed key, a method or an accessor/u,
    ],
    [
      'y = x.size;',
      table('get size() { return 1; }'),
      /may give "size" through/u,
    ],
    [
      'y = x.size;',
      table('size: 1, ...other'),
      /may give "size" through/u,
    ],
    [
      'y = x.size;',
      table('size: 1, [key]: 2'),
      /may give "size" through/u,
    ],
    [
      'y = x.size();',
      table('size: 4'),
      /A member called here must be an arrow function/u,
    ],
    [
      'y = x.load(1);',
      table('load: async (n: number) => n'),
      /An async option function answers a promise, so it is never inlined as what it returns: async/u,
    ],
    [
      'y = x.list();',
      table('list: function* () { yield 1; }'),
      /A member called here must be an arrow function/u,
    ],
    [
      'y = x.size();',
      table('size: () => this.length'),
      /The option's code reads "this", which names another thing where it lands/u,
    ],
    [
      'y = x.now;',
      table('now: Date.now()'),
      /A member read as a value must have no effect/u,
    ],
    [
      'y = x.size;',
      `const helper = 1;\n${table('size: helper')}`,
      '"helper" is declared in an option module and read by code that left it behind: x.size',
    ],
    [
      'x.size = 1;',
      table('size: 4'),
      /can be read, never written: x\.size = 1/u,
    ],
    [
      'y = x.twice();',
      table('twice: (n: number) => n + n'),
      /plain name with an argument/u,
    ],
    [
      'y = x.twice(a);',
      table('twice: (n = 1) => n + n'),
      /plain name with an argument/u,
    ],
    [
      'y = x.twice(a);',
      table('twice: (...n: number[]) => n'),
      /plain name with an argument/u,
    ],
    [
      'y = x.twice(a);',
      table('twice: ({ n }: P) => n'),
      /plain name with an argument/u,
    ],
    [
      'y = x.zero(f());',
      table('zero: () => 0'),
      /takes no parameter for must have no effect/u,
    ],
    [
      'y = x.same(...a);',
      table('same: (n: number) => n'),
      /none may be spread/u,
    ],
    [
      'y = x.twice(inner);',
      table('twice: (n: number) => [n].map((inner) => inner + n)'),
      /would capture it/u,
    ],
    [
      'y = x.twice(f());',
      table('twice: (n: number) => n + n'),
      /must be read once, and "n" is read 2 times/u,
    ],
    [
      'y = x.none(f());',
      table('none: (n: number) => 0'),
      /must be read once, and "n" is read 0 times/u,
    ],
    [
      'y = x.later(f());',
      table('later: (n: number) => () => n'),
      /"n" is read later/u,
    ],
    [
      'y = x.later(f());',
      table('later: (n: number) => [() => [n]]'),
      /"n" is read later/u,
    ],
    [
      'y = x.maybe(f());',
      table('maybe: (n: number) => (a ? n : 0)'),
      /"n" is read later/u,
    ],
    [
      'y = x.maybe(f());',
      table('maybe: (n: number) => (a ? 0 : n)'),
      /"n" is read later/u,
    ],
    [
      'y = x.maybe(f());',
      table('maybe: (n: number) => a && n'),
      /"n" is read later/u,
    ],
    [
      'y = x.maybe(f());',
      table('maybe: (n: number) => a || n'),
      /"n" is read later/u,
    ],
    [
      'y = x.maybe(f());',
      table('maybe: (n: number) => a ?? n'),
      /"n" is read later/u,
    ],
    [
      'y = x.pair(f(), g());',
      table('pair: (a: number, b: number) => [b, a]'),
      /read in another order/u,
    ],
    [
      'y = x.make();',
      table('make: () => {\n  const a = 1;\n\n  return a;\n}'),
      /must only return one/u,
    ],
    [
      'y = x.make();',
      table('make: () => {\n  return;\n}'),
      /must only return one/u,
    ],
    [
      'y = x.make();',
      table('make: () => {\n}'),
      /must only return one/u,
    ],
  ])('refuses %s from %j', (body, option, message) => {
    const run = (): string => {
      return inlined(body, option);
    };

    expect(run).toThrow(message);
  });
});

describe('inlineCall', () => {
  it('puts the returned expression in place of the call', () => {
    const written = inlined('y = x(1) * 2;', 'export const x = (n: number) => n + 1;\n');

    expect(written).toBe('y = (1 + 1) * 2;');
  });

  it('keeps a call that lands as what `new` constructs in parentheses (F10)', () => {
    const written = inlined('export const y = x(pick());', 'export const x = (C: new () => object) => new C();\n');

    expect(written).toBe('export const y = new (pick())();');
  });

  it('keeps a shorthand member whose parameter takes a name of its own spelling', () => {
    const written = inlined('y = x(n);', 'export const x = (n: number) => ({ n });\n');

    expect(written).toBe('y = { n };');
  });

  it('puts a negative number that lands as the base of a power in parentheses (F23)', () => {
    const written = inlined('y = x(-1);', 'export const x = (n: number) => n ** 2;\n');

    expect(written).toBe('y = (-1) ** 2;');
  });

  it.each([
    ['export const x = 4;\n'],
    ['export const x = function () {\n  return 1;\n};\n'],
    ['export type x = number;\n'],
    ['export const x = function* () {\n  yield 1;\n};\n'],
  ])('refuses %j, which is not an arrow function', (option) => {
    const run = (): string => {
      return inlined('y = x(1);', option);
    };

    expect(run).toThrow(/An option export called or rendered here must be an arrow function: x/u);
  });

  it('refuses a block that does more than return', () => {
    const run = (): string => {
      return inlined('y = x();', 'export const x = () => {\n  return 1;\n  f();\n};\n');
    };

    expect(run).toThrow('A function inlined as an expression must only return one');
  });

  it('refuses an async arrow, whose call answers a promise (F4)', () => {
    const run = (): string => {
      return inlined('export const p = x(1);', 'export const x = async (n: number) => n;\n');
    };

    expect(run).toThrow('An async option function answers a promise, so it is never inlined as what it returns: async');
  });
});

describe('inlineCall, for arguments that run or may be written', () => {
  it('refuses an argument with an effect after an import the option reads', () => {
    const run = (): string => {
      return inlined('y = x(h());', 'import { live } from \'lib\';\n\nexport const x = (a: number) => [live, a];\n');
    };

    expect(run).toThrow('An argument with an effect must run before "live" is read, which it may change: live');
  });

  it('fills an argument with an effect before an import the option reads', () => {
    const option = 'import { live } from \'lib\';\n\nexport const x = (a: number) => [a, live];\n';
    const text = inlined('y = x(h());', option);
    expect(text).toContain('y = [h(), live];');
  });

  it('refuses an argument with an effect that the option\'s own call would run after (F9a)', () => {
    const run = (): string => {
      return inlined('export const y = x(h());', 'export const x = (a: number) => g() + a;\n');
    };

    expect(run).toThrow('An argument with an effect must run first, and "a" is read after this, which may act: g()');
  });

  it('refuses an argument with an effect that an optional chain may skip (F9b)', () => {
    const run = (): string => {
      return inlined('export const y = x(h());', 'export const x = (a: number) => o?.m(a);\n');
    };

    expect(run).toThrow('An argument with an effect must run where the call did, and "a" is read later: h()');
  });

  it('refuses a let a closure would read after the base writes it (F9c)', () => {
    const base = 'let n = 0;\nexport const get = x(n);\nn += 1;';

    const run = (): string => {
      return inlined(base, 'export const x = (v: number) => () => v;\n');
    };

    const message = 'An argument that may be written must be read before anything can write it, and "v" is not: n';

    expect(run).toThrow(message);
  });

  it.each([
    [
      'y = x(h());',
      'export const x = (a: number) => [b, a, g()];\n',
      'y = [b, h(), g()];',
    ],
    [
      'y = x(h(), k());',
      'export const x = (a: number, b: number) => a + b;\n',
      'y = h() + k();',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => [() => g(), a];\n',
      'y = [() => g(), h()];',
    ],
    [
      'const n = 0;\ny = x(n);',
      'export const x = (v: number) => () => v;\n',
      'const n = 0;\ny = () => n;',
    ],
    [
      'y = (n: number) => x(n);',
      'export const x = (v: number) => () => v;\n',
      'y = (n: number) => () => n;',
    ],
    [
      'let n = 0;\ny = x(n);',
      'export const x = (v: number) => (c ? v : 0);\n',
      'let n = 0;\ny = c ? n : 0;',
    ],
    [
      'y = x(h(), a.b);',
      'export const x = (m: number, n: number) => [m, n];\n',
      'y = [h(), a.b];',
    ],
    [
      'const a = { b: 1 };\ny = x(a.b, h());',
      'export const x = (m: number, n: number) => [m, n];\n',
      'const a = { b: 1 };\ny = [a.b, h()];',
    ],
    [
      'y = x(h());',
      'export const x = (o: O) => o?.a;\n',
      'y = h()?.a;',
    ],
    [
      'let n = 0;\ny = x({ n: 1 });',
      'export const x = (v: V) => () => v;\n',
      'let n = 0;\ny = () => ({ n: 1 });',
    ],
    [
      'let n = 0;\ny = x(() => n);',
      'export const x = (f: F) => [g(), f];\n',
      'let n = 0;\ny = [g(), () => n];',
    ],
  ])('fills %s from %j', (body, option, expected) => {
    const written = inlined(body, option);

    expect(written).toBe(expected);
  });

  it.each([
    [
      'y = x(h());',
      'export const x = (a: number) => b.c + a;\n',
      'and "a" is read after this, which may act: b.c',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => [b = 1, a];\n',
      'and "a" is read after this, which may act: b = 1',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => ({ ...o, k: a });\n',
      'and "a" is read after this, which may act: ...o',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => [new C(), a];\n',
      'and "a" is read after this, which may act: new C()',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => [t`s`, a];\n',
      'and "a" is read after this, which may act: t`s`',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => [i++, a];\n',
      'and "a" is read after this, which may act: i++',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => [--i, a];\n',
      'and "a" is read after this, which may act: --i',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => o?.[a];\n',
      '"a" is read later',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => (o ||= a);\n',
      '"a" is read later',
    ],
    [
      'y = x(h());',
      'export const x = (a: number) => class { k = a; };\n',
      '"a" is read later',
    ],
    [
      'const a = { b: 1 };\ny = x(a.b, h());',
      'export const x = (m: number, n: number) => [n, m];\n',
      'An argument that may be written must be read before anything can write it, and "m" is not: a.b',
    ],
    [
      'const a = { b: 1 };\ny = x(h(), a.b);',
      'export const x = (m: number, n: number) => [n, m];\n',
      'and "n" is not: a.b',
    ],
    [
      'let n = 0;\ny = x(n);',
      'export const x = (v: number) => [g(), v];\n',
      'and "v" is not: n',
    ],
    [
      'let n = 0;\ny = x([n]);',
      'export const x = (v: number[]) => () => v;\n',
      'and "v" is not: [n]',
    ],
    [
      'let { n } = o;\ny = x(n);',
      'export const x = (v: number) => () => v;\n',
      'and "v" is not: n',
    ],
    [
      'y = (n: number) => {\n  n += 1;\n\n  return x(n);\n};',
      'export const x = (v: number) => () => v;\n',
      'and "v" is not: n',
    ],
    [
      'y = ({ n }: P) => {\n  n = 1;\n\n  return x(n);\n};',
      'export const x = (v: number) => () => v;\n',
      'and "v" is not: n',
    ],
  ])('refuses %s from %j', (body, option, message) => {
    const run = (): string => {
      return inlined(body, option);
    };

    expect(run).toThrow(message);
  });
});

describe('inlineValue', () => {
  it.each([
    [
      'y = x * 2;',
      'export const x = 1 + 2;\n',
      'y = (1 + 2) * 2;',
    ],
    [
      'y = { x };',
      'export const x = 4;\n',
      'y = { x: 4 };',
    ],
    [
      '{\n    y = x;\n}',
      'export const x = {\n  a: 1,\n};\n',
      '{\n    y = {\n      a: 1,\n    };\n}',
    ],
    [
      'y = x;',
      'export const x = (4 satisfies number);\n',
      'y = 4;',
    ],
  ])('fills %s from %j', (body, option, expected) => {
    const written = inlined(body, option);

    expect(written).toBe(expected);
  });

  it.each([
    ['y = x;', 'export const x = Date.now();\n'],
    ['y = x;', 'export let x: number;\n'],
    ['y = x;', 'export interface x {}\n'],
    ['x = 2;', 'export const x = 1;\n'],
    ['x += 2;', 'export const x = 1;\n'],
  ])('refuses %s from %j', (body, option) => {
    const run = (): string => {
      return inlined(body, option);
    };

    expect(run).toThrow(/must be a constant with no effect, never written/u);
  });
});

describe('inlineValue, for a value that reads its own module', () => {
  it('refuses a name the option module declares and keeps', () => {
    const run = (): string => {
      return inlined('y = x;', 'const helper = 1;\n\nexport const x = helper;\n');
    };

    expect(run).toThrow('"helper" is declared in an option module and read by code that left it behind: x');
  });
});

describe('kindOf', () => {
  it.each([
    ['1', 'stable'],
    ['h()', 'effect'],
    ['{ a: 1 }.a', 'mutable'],
  ])('answers how %s can change by moving', (text, expected) => {
    const sources = sourcesOf('', {}, {}, NO_TRUST);
    const file = parse(`y = ${text};`);
    const proof: Proof = {
      checker: scopeOf(file, sources.modules, sources.held),
      sources,
      given: new Map(),
    };
    const [assigned] = collect(file, ts.isBinaryExpression);
    const kind = assigned === undefined ? undefined : kindOf(proof, assigned.right);

    expect(kind).toBe(expected);
  });
});

describe('exportedValue, arrowOf and returnedOf', () => {
  it('answers no value for a name with no export', () => {
    const sources = sourcesOf('import { x } from \'./p\';\n', { './p': 'export interface x {}\n' }, {}, NO_TRUST);
    const value = exportedValue(sources, 'x');

    expect(value).toBeUndefined();
  });

  it('answers the arrow an export holds, and what it returns', () => {
    const option = 'export const x = () => {\n  return 4;\n};\n';
    const sources = sourcesOf('import { x } from \'./p\';\n\ny = x();\n', { './p': option }, {}, NO_TRUST);
    const [local] = referencesIn(parse(sources.body), 'x');
    const returned = local === undefined ? undefined : returnedOf(arrowOf(sources, local));

    expect(returned?.getText()).toBe('4');
  });
});

// The arrow an option exports as `f`, with a checker over it.
const calledOf = (option: string): Called => {
  const file = parse(option);
  const checker = scopeOf(parse(''), new Map([['./p', file]]), new Map());
  const [statement] = file.statements;
  const [declaration] = statement !== undefined && ts.isVariableStatement(statement)
    ? statement.declarationList.declarations
    : [];
  const arrow = declaration?.initializer;

  if (arrow === undefined || !ts.isArrowFunction(arrow)) {
    throw new Error(`No arrow in ${option}`);
  }

  const called: Called = {
    checker,
    arrow,
    returned: returnedOf(arrow),
  };

  return called;
};

describe('captureCheck, effectCheck and substitutions', () => {
  it('lets an argument through that reads nothing the option code binds around the parameter', () => {
    const {
      checker,
      arrow,
      returned,
    } = calledOf('export const f = (n: number) => [n].map((each) => each + n);\n');
    const [parameter] = arrow.parameters;
    const argument = expressionOf('other.each');
    const pairs: [ts.Declaration, ts.Expression][] = parameter === undefined ? [] : [[parameter, argument]];
    const given = new Map(pairs);

    const run = (): void => {
      captureCheck(checker, returned, given);
    };

    expect(run).not.toThrow();
  });

  it('refuses an argument that reads a name the option code binds around a read of the parameter', () => {
    const {
      checker,
      arrow,
      returned,
    } = calledOf('export const f = (n: number) => [1].map((each) => each + n);\n');
    const [parameter] = arrow.parameters;
    const argument = expressionOf('each');
    const pairs: [ts.Declaration, ts.Expression][] = parameter === undefined ? [] : [[parameter, argument]];
    const given = new Map(pairs);

    const run = (): void => {
      captureCheck(checker, returned, given);
    };

    expect(run).toThrow('"each" is also bound inside the option\'s code, which would capture it: each');
  });

  it('lets arguments with no effect be read in any order', () => {
    const {
      checker,
      arrow,
      returned,
    } = calledOf('export const f = (a: number, b: number) => [b, a];\n');
    const passed = arrow.parameters
      .map((parameter) => {
        const each: Passed = {
          declaration: parameter,
          kind: 'stable',
          shown: parameter,
        };

        return each;
      });

    const proof: Proof = {
      checker,
      sources: sourcesOf('', {}, {}, {
        plainData: [],
        pureCalls: [],
      }),
      given: new Map(),
    };

    const run = (): void => {
      effectCheck(proof, returned, passed);
    };

    expect(run).not.toThrow();
  });

  it('answers one edit per read of the parameter, each over the read\'s own span, and none for a shadow', () => {
    const option = 'export const f = (n: number) => n + [1].map((n) => n)[0] + n;\n';
    const {
      checker,
      arrow,
      returned,
    } = calledOf(option);
    const [parameter] = arrow.parameters;
    const argument = expressionOf('a * 2');
    const edits = parameter === undefined ? [] : substitutions(checker, returned, parameter, argument, plain('a * 2'));
    const first = option.indexOf('n +');
    const last = option.lastIndexOf('n;');

    expect(edits).toStrictEqual([
      {
        start: first,
        end: first + 1,
        insert: 'a * 2',
        copies: [],
      },
      {
        start: last,
        end: last + 1,
        insert: 'a * 2',
        copies: [],
      },
    ]);
  });
});

describe('kindOf, for an imported name', () => {
  it.each([
    ['live', 'mutable'],
    ['whole', 'mutable'],
    ['counted', 'mutable'],
    ['fixed', 'stable'],
    ['space', 'stable'],
    ['declared', 'stable'],
    ['own', 'stable'],
    ['unknown', 'stable'],
    ['() => live', 'stable'],
  ])('reads %s as %s', (argument, expected) => {
    const base = [
      'import whole, { live } from \'lib\';',
      'import * as space from \'space\';',
      'import { declared } from \'tokens\';',
      'import { counted, fixed } from \'./held\';',
      '',
      'const own = 1;',
      `y = ${argument};`,
      '',
    ].join('\n');
    const held = { './held': 'export let counted = 0;\nexport const fixed = 1;\n' };
    const trust = {
      plainData: ['tokens'],
      pureCalls: [],
    };
    const sources = sourcesOf(base, {}, held, trust);
    const file = parse(sources.body);
    const checker = scopeOf(file, sources.modules, sources.held);
    const [assignment] = collect(file, ts.isBinaryExpression);
    const proof: Proof = {
      checker,
      sources,
      given: new Map(),
    };

    const kind = assignment && kindOf(proof, assignment.right);
    expect(kind).toBe(expected);
  });

  it('reads a parameter that shadows the import as stable', () => {
    const base = "import { live } from 'lib';\n\nconst fill = (live: number) => {\n  y = live;\n};\n";
    const sources = sourcesOf(base, {}, {}, NO_TRUST);
    const file = parse(sources.body);
    const proof: Proof = {
      checker: scopeOf(file, sources.modules, sources.held),
      sources,
      given: new Map(),
    };
    const [assignment] = collect(file, ts.isBinaryExpression);
    const kind = assignment && kindOf(proof, assignment.right);

    expect(kind).toBe('stable');
  });
});

describe('inlineValue and inlineMember, for a value read twice', () => {
  const readTwice = (body: string, option: string): string[] => {
    const sources = sourcesOf(`import { x } from './p';\n\n${body}`, { './p': option }, {}, NO_TRUST);
    const file = parse(sources.body);
    const checker = scopeOf(file, sources.modules, sources.held);

    return collect(file, ts.isIdentifier)
      .filter((read) => {
        return read.text === 'x';
      })
      .flatMap((read) => {
        const { parent } = read;

        return ts.isPropertyAccessExpression(parent)
          ? inlineMember(file.text, sources, read, parent, checker)
          : inlineValue(file.text, sources, read, checker);
      })
      .map((edit) => {
        return edit.insert;
      });
  };

  it.each([
    ['y = x === x;', 'export const x = { a: 1 };\n'],
    ['y = [x, x];', 'export const x = () => 1;\n'],
    ['y = x.a === x.a;', 'export const x = { a: [1] };\n'],
    ['y = [x, x.a];', 'export const x = { a: [1] };\n'],
    ['y = [x.a, x];', 'export const x = { a: [1] };\n'],
  ])('refuses %s, which would make it anew', (body, option) => {
    const run = (): string[] => {
      return readTwice(body, option);
    };

    expect(run).toThrow('is read twice, and would be two values');
  });

  it.each([
    [
      'y = [x, x];',
      'export const x = 1;\n',
      ['1', '1'],
    ],
    [
      'y = [...x, ...x];',
      'export const x = [1];\n',
      ['[1]', '[1]'],
    ],
    [
      'y = [x.a, x.b];',
      'export const x = { a: [1], b: [2] };\n',
      ['[1]', '[2]'],
    ],
  ])('fills %s', (body, option, expected) => {
    const inserts = readTwice(body, option);
    expect(inserts).toEqual(expected);
  });

  it.each([
    ['y = x.a;', 'export const x = { a: 1, c: log() };\n'],
    ['y = x.a();', 'export const x = { a: () => 1, c: log() };\n'],
    ['y = x.a;', 'export const x = { ...log(), a: 1 };\n'],
    ['y = x.a;', 'export const x = { [log()]: 2, a: 1 };\n'],
  ])('refuses %s of %s, whose other members act', (body, option) => {
    const run = (): string[] => {
      return readTwice(body, option);
    };

    expect(run).toThrow('A member beside the one read must have no effect');
  });
});

describe('inlineValue and inlineMember, for a value that reads an import', () => {
  const readOf = (body: string, option: string, plainData: string[]): string[] => {
    const trust = { plainData, pureCalls: [] };
    const base = `import { hit } from 'other';\nimport { x } from './p';\n\n${body}\n`;
    const sources = sourcesOf(base, { './p': `import { live } from 'lib';\n\n${option}` }, {}, trust);
    const file = parse(sources.body);
    const checker = scopeOf(file, sources.modules, sources.held);

    return collect(file, ts.isIdentifier)
      .filter((read) => {
        return read.text === 'x';
      })
      .flatMap((read) => {
        const { parent } = read;

        return ts.isPropertyAccessExpression(parent)
          ? inlineMember(file.text, sources, read, parent, checker)
          : inlineValue(file.text, sources, read, checker);
      })
      .map((edit) => {
        return edit.insert;
      });
  };

  it.each([
    ['hit(); y = x;', 'export const x = live;\n'],
    ['hit(); y = x;', 'export const x = [live];\n'],
    ['hit(); y = x.a;', 'export const x = { a: live };\n'],
    ['y = () => x;', 'export const x = live;\n'],
    ['y = () => x.a;', 'export const x = { a: live };\n'],
    ['class Y { a = x; }', 'export const x = live;\n'],
    ['y = () => { @hit(x) class Y {} };', 'export const x = live;\n'],
  ])('refuses %s, which reads it later than the option did', (body, option) => {
    const run = (): string[] => {
      return readOf(body, option, []);
    };

    expect(run).toThrow('"live" is imported where the engine cannot see it stay the same, and is read later here');
  });

  it.each([
    [
      'y = x; hit();',
      'export const x = live;\n',
      [],
      ['live'],
    ],
    [
      'y = flag ? x : 0;',
      'export const x = live;\n',
      [],
      ['live'],
    ],
    [
      '@hit(x) class Y {}',
      'export const x = live;\n',
      [],
      ['live'],
    ],
    [
      'hit(); y = x;',
      'export const x = () => live;\n',
      [],
      ['() => live'],
    ],
    [
      'hit(); y = () => x.a;',
      'export const x = { a: live };\n',
      ['lib'],
      ['live'],
    ],
  ])('fills %s of %s', (body, option, plainData, expected) => {
    const inserts = readOf(body, option, plainData);
    expect(inserts).toEqual(expected);
  });
});
