import { sourceCodeFrom } from '@mocks/sourceCodeFrom';
import tseslint from 'typescript-eslint';
import { expect, it } from 'vitest';

import { isClassUse, isMockImplementation } from './usageUtils.ts';

it.each([
  'vi.fn(function () {});',
  'vitest.fn(function () {});',
  'jest.fn(function () {});',
  'load.mockImplementation(function () {});',
  'load.mockImplementationOnce(function () {});',
  'load.withImplementation(function () {}, run);',
  "vi.spyOn(service, 'Client').mockImplementation(function () {});",
])('reads the function in %s as the implementation of a mock', (code) => {
  const { lastNode } = sourceCodeFrom(code);
  const fn = lastNode('FunctionExpression');
  const isImplementation = isMockImplementation(fn);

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
])('reads the function in %s as no mock', (code) => {
  const { lastNode } = sourceCodeFrom(code);
  const fn = lastNode('FunctionExpression');
  const isImplementation = isMockImplementation(fn);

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

it('counts no other member of the name', () => {
  const { firstNode } = sourceCodeFrom('Widget.displayName;');
  const widget = firstNode('Identifier');
  const isClass = isClassUse(widget);

  expect(isClass).toBe(false);
});
