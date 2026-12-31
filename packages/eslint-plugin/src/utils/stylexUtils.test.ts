import { sourceCodeFrom } from '@mocks/sourceCodeFrom';
import tseslint from 'typescript-eslint';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { isStylexStyle } from './stylexUtils.ts';

const isStyle = (code: string): boolean => {
  const { firstNode } = sourceCodeFrom(code, tseslint.parser);
  const arrow = firstNode('ArrowFunctionExpression');

  return isStylexStyle(arrow);
};

describe('isStylexStyle', () => {
  it('is true for a function that is a property of the object stylex.create takes', () => {
    const isFound = isStyle('stylex.create({ bar: (width) => ({ width }) });');

    expect(isFound).toBe(true);
  });

  it.each([
    'const bar = (width) => ({ width });',
    'const styles = { bar: (width) => ({ width }) };',
    'create({ bar: (width) => ({ width }) });',
    'css.create({ bar: (width) => ({ width }) });',
    'stylex.keyframes({ bar: (width) => ({ width }) });',
    'stylex.create({ bar: { width: (width) => ({ width }) } });',
  ])('is false for %s', (code) => {
    const isFound = isStyle(code);

    expect(isFound).toBe(false);
  });
});
