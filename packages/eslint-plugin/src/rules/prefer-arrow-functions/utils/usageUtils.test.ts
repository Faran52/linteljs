import { sourceCodeFrom } from '@mocks/sourceCodeFrom';
import tseslint from 'typescript-eslint';
import { expect, it } from 'vitest';

import { isClassUse, isMockValue } from './usageUtils.ts';

it.each([
  'vi.fn(function () {});',
  'vitest.fn(function () {});',
  'jest.fn(function () {});',
  'load.mockImplementation(function () {});',
  'load.mockImplementationOnce(function () {});',
  'load.withImplementation(function () {}, run);',
  "vi.spyOn(service, 'Client').mockImplementation(function () {});",
  "vi.mock('./api', () => ({ Client: function () {} }));",
  "vi.doMock('./api', () => ({ Client: function () {} }));",
  "vitest.mock('./api', () => ({ Client: function () {} }));",
  "jest.mock('./api', () => ({ default: { Client: function () {} } }), { virtual: true });",
  "jest.doMock('./api', () => { return function () {}; });",
  "vi.mock(import('./api'), async () => { if (ready) { return { Client: function () {} }; } });",
  "vi.mock('./api', function () { return { Client: function () {} }; });",
])('reads the function in %s as the implementation of a mock', (code) => {
  const { lastNode } = sourceCodeFrom(code);
  const fn = lastNode('FunctionExpression');
  const isImplementation = isMockValue(fn);

  expect(isImplementation).toBe(true);
});

it.each([
  'const run = function () {};',
  'fn(function () {});',
  'other.fn(function () {});',
  'held.vi.fn(function () {});',
  'vi.waitFor(function () {});',
  "vi['fn'](function () {});",
  'load.withImplementation(run, function () {});',
  'class Fake { #mockImplementation; set() { this.#mockImplementation(function () {}); } }',
  "vi.mock('./api', function () {});",
  "vi.mock('./api', () => ({ load: run(function () {}) }));",
  "vi.mock('./api', () => { rows.map(function () {}); });",
  "vi.mock('./api', () => { const load = () => { return function () {}; }; });",
  "vi.mock('./api', (load = function () {}) => load);",
  "vi.mock(() => function () {}, './api');",
  "vi.when('./api', () => function () {});",
  "vi['mock']('./api', () => function () {});",
  "held.vi.mock('./api', () => function () {});",
  "other.mock('./api', () => function () {});",
  "mock('./api', () => function () {});",
  'const make = () => function () {};',
  'return function () {};',
])('reads the function in %s as no mock', (code) => {
  const { lastNode } = sourceCodeFrom(code, tseslint.parser);
  const fn = lastNode('FunctionExpression');
  const isImplementation = isMockValue(fn);

  expect(isImplementation).toBe(false);
});

it.each([
  'new Widget();',
  'new (Widget as Constructor)();',
  'new (Widget! satisfies Constructor)();',
  '(class extends Widget {});',
  'Widget.prototype;',
  '(Widget as Constructor).prototype;',
])('counts the first name in %s as used as a class', (code) => {
  const { firstNode } = sourceCodeFrom(code, tseslint.parser);
  const widget = firstNode('Identifier');
  const isClass = isClassUse(widget);

  expect(isClass).toBe(true);
});

it.each([
  ['new (<Constructor>Widget)();', true],
  ['class Panel extends Widget {}', true],
  ['vi.fn(Widget);', true],
  ["vi.mock('./api', () => ({ Widget }));", true],
  ["vi.mock('./api', () => ({ Panel: Widget }) as any);", true],
  ['panel instanceof Widget;', true],
  ['panel instanceof (Widget as any);', true],
  ['panel === Widget;', false],
  ['new Panel(Widget);', false],
  ['class Widget {}', false],
  ['(class Widget {});', false],
  ['run(Widget);', false],
  ['run(Widget as Constructor);', false],
  ['prototype[Widget];', false],
  ['panel.prototype;', false],
])('reads the last name in %s as used as a class: %s', (code, expected) => {
  const { lastNode } = sourceCodeFrom(code, tseslint.parser);
  const widget = lastNode('Identifier');
  const isClass = isClassUse(widget);

  expect(isClass).toBe(expected);
});

it('counts no name on the left of instanceof', () => {
  const { firstNode } = sourceCodeFrom('Widget instanceof Panel;');
  const widget = firstNode('Identifier');
  const isClass = isClassUse(widget);

  expect(isClass).toBe(false);
});

it('counts no other member of the name', () => {
  const { firstNode } = sourceCodeFrom('Widget.displayName;');
  const widget = firstNode('Identifier');
  const isClass = isClassUse(widget);

  expect(isClass).toBe(false);
});
