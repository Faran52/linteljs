import { type ParsedSnippet, sourceCodeFrom } from '@mocks/sourceCodeFrom';
import tseslint from 'typescript-eslint';
import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  asElement,
  elementAttributesOf,
  findProp,
  type JsxElement,
  LABEL_PROPS,
  openingOf,
} from '../../../utils/jsxUtils.ts';
import { mustFind } from '../../../utils/ruleUtils.ts';

import {
  hasName,
  hasNameInside,
  isEmptyLabel,
  nativeNameOf,
} from './nameUtils.ts';

const parse = (code: string): ParsedSnippet => {
  const parserOptions = { ecmaFeatures: { jsx: true } };

  return sourceCodeFrom(code, tseslint.parser, parserOptions);
};

const elementFrom = (jsx: string): JsxElement => {
  const { firstNode } = parse(`const view = ${jsx};`);
  const node = firstNode('JSXElement');

  return asElement(node);
};

describe('nativeNameOf', () => {
  it.each([
    ["import { Pressable } from 'react-native'; <Pressable />;", 'Pressable'],
    ["import { Pressable as Press } from 'react-native'; <Press />;", 'Pressable'],
    ["import * as RN from 'react-native'; <RN.Pressable />;", 'Pressable'],
    ["import { Animated } from 'react-native'; <Animated.View />;", 'View'],
    ["import RN from 'react-native'; <RN />;", undefined],
    ["import { 'Pressable' as Press } from 'react-native'; <Press />;", undefined],
    ["import { Pressable } from './ui'; <Pressable />;", undefined],
    ['const Pressable = make(); <Pressable />;', undefined],
    ['<Pressable />;', undefined],
  ])('reads %s as %s', (code, expected) => {
    const { firstNode, sourceCode } = parse(code);
    const node = firstNode('JSXElement');
    const scope = sourceCode.getScope(node);
    const element = asElement(node);
    const { name } = openingOf(element);
    const elementName = mustFind(name);

    const nativeName = nativeNameOf(scope, elementName);
    expect(nativeName).toBe(expected);
  });
});

describe('isEmptyLabel', () => {
  it.each([
    ['""', true],
    ['{` `}', true],
    ['{on ? "" : undefined}', true],
    ['{undefined}', false],
    ['{null}', false],
    ['{on ? "" : "Save"}', false],
    ['{label}', false],
  ])('reads a label of %s as empty: %s', (label, expected) => {
    const element = elementFrom(`<Pressable accessibilityLabel=${label} />`);
    const attribute = findProp(elementAttributesOf(element), LABEL_PROPS);

    const isEmpty = isEmptyLabel(mustFind(attribute));
    expect(isEmpty).toBe(expected);
  });
});

describe('hasName', () => {
  it.each([
    ['aria-label="Save"', true],
    ['aria-labelledby="heading"', true],
    ['alt="Save"', true],
    ['title={title}', true],
    ['title=""', false],
    ['accessibilityLabel={undefined}', false],
    ['accessibilityLabel={undefined} aria-label="Save"', true],
    ['role="button"', false],
  ])('reads an element with %s as named: %s', (props, expected) => {
    const element = elementFrom(`<Pressable ${props} />`);
    const attributes = elementAttributesOf(element);

    const isNamed = hasName(attributes);
    expect(isNamed).toBe(expected);
  });
});

describe('hasNameInside', () => {
  it.each([
    ['Save', true],
    ['  ', false],
    ['<Text>Save</Text>', true],
    ['<Image alt="Save" />', true],
    ['<View><Image accessibilityLabel="Save" /></View>', true],
    ['<Icon name="save" />', false],
    ['{label}', true],
    ['{/* icon */}', false],
    ['{null}', false],
    ['{on && <Icon />}', false],
    ['{on && <Text>Save</Text>}', true],
    ['{label || <Icon />}', true],
    ['{on ? <Icon /> : <>Save</>}', true],
  ])('reads %s as a name: %s', (child, expected) => {
    const element = elementFrom(`<Pressable>${child}</Pressable>`);

    const isNamed = hasNameInside(element);
    expect(isNamed).toBe(expected);
  });

  it('reads an element with no children as silent', () => {
    const isNamed = hasNameInside({ type: 'JSXElement' });
    expect(isNamed).toBe(false);
  });
});
