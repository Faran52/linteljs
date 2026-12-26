// JSX is absent from ESLint's ESTree types; structural, so a test can hand these a plain object.

import { NO_CHILDREN } from '../constants.ts';

import {
  isIdentifierNamed,
  type MaybeNamedNode,
  mustFind,
  type NodeLocation,
  type TypedNode,
} from './ruleUtils.ts';

export interface JsxName {
  type: string;
  name?: string | JsxName | undefined;
  namespace?: JsxName | undefined;
  object?: JsxName | undefined;
  property?: JsxName | undefined;
}

export type LiteralValue = string | number | boolean | null | undefined;

interface TextValue {
  cooked?: string | null | undefined;
}

interface TemplateText {
  value: TextValue;
}

interface TypeAnnotation {
  typeName?: (TypedNode & MaybeNamedNode) | undefined;
}

export interface JsxExpression {
  type: string;
  value?: LiteralValue;
  name?: string | undefined;
  operator?: string | undefined;
  // The operand and type of `x as const`, and the text of a template literal.
  expression?: JsxExpression | undefined;
  typeAnnotation?: TypeAnnotation | undefined;
  quasis?: TemplateText[] | undefined;
  properties?: JsxProperty[] | undefined;
  elements?: (JsxExpression | null)[] | undefined;
  // The branches of `a && <X />` and `a ? <X /> : <Y />`, and the parts of an element or fragment written there.
  left?: JsxExpression | undefined;
  right?: JsxExpression | undefined;
  consequent?: JsxExpression | undefined;
  alternate?: JsxExpression | undefined;
  openingElement?: JsxOpeningElement | undefined;
  children?: JsxChild[] | undefined;
}

export interface JsxProperty {
  type: string;
  computed?: boolean | undefined;
  key?: JsxExpression | undefined;
  value?: JsxExpression | undefined;
}

export interface JsxAttributeValue {
  type: string;
  value?: LiteralValue;
  expression?: JsxExpression | undefined;
}

export interface JsxAttribute {
  type: 'JSXAttribute';
  name: JsxName;
  value?: JsxAttributeValue | null | undefined;
  loc?: NodeLocation | undefined;
}

export interface JsxSpreadAttribute {
  type: 'JSXSpreadAttribute';
}

export type JsxAttributeLike = JsxAttribute | JsxSpreadAttribute;

export interface JsxOpeningElement {
  type?: string | undefined;
  name?: JsxName | undefined;
  attributes?: JsxAttributeLike[] | undefined;
}

export interface JsxChild {
  type: string;
  value?: string | undefined;
  expression?: JsxExpression | undefined;
  openingElement?: JsxOpeningElement | undefined;
  children?: JsxChild[] | undefined;
}

export interface JsxElement {
  type?: string | undefined;
  openingElement?: JsxOpeningElement | undefined;
  children?: JsxChild[] | undefined;
}

interface Attributed {
  attributes: JsxAttributeLike[];
}

type ElementTest = (element: JsxElement) => boolean;

// React Native maps the ARIA alias onto the legacy name, so a rule must know both.
export const LABEL_PROPS = ['accessibilityLabel', 'aria-label'] as const;

export const LABELLED_BY_PROPS = ['accessibilityLabelledBy', 'aria-labelledby'] as const;

export const HINT_PROPS = ['accessibilityHint'] as const;

const TOUCH_HANDLER_PROPS = [
  'onPress',
  'onPressIn',
  'onPressOut',
  'onLongPress',
  'onAccessibilityTap',
] as const;

export const TOUCHABLE_COMPONENTS: readonly string[] = [
  'Button',
  'Pressable',
  'Switch',
  'TextInput',
  'Touchable',
  'TouchableBounce',
  'TouchableHighlight',
  'TouchableNativeFeedback',
  'TouchableOpacity',
  'TouchableWithoutFeedback',
];

// Not `accessible={false}`: it drops the focus stop and leaves children reachable, which is not hidden.
const HIDDEN_PROPS = ['aria-hidden', 'accessibilityElementsHidden'] as const;

const isElementList = (node: TypedNode): node is TypedNode & Attributed => {
  return 'attributes' in node && Array.isArray(node.attributes);
};

// A lint run never hands over anything else, so only a direct call reaches the declining arm.
export const attributesOf = (node: TypedNode): JsxAttributeLike[] => {
  return isElementList(node) ? node.attributes : [];
};

export const elementNameOf = (name: JsxName | undefined): string => {
  if (!name) {
    return '';
  }

  if (typeof name.name === 'string') {
    return name.name;
  }

  if (name.property) {
    return elementNameOf(name.property);
  }

  return elementNameOf(name.name);
};

export const hasSpread = (attributes: JsxAttributeLike[]): boolean => {
  return attributes
    .some((attribute) => {
      return attribute.type === 'JSXSpreadAttribute';
    });
};

export const findProp = (
  attributes: JsxAttributeLike[],
  names: readonly string[],
): JsxAttribute | undefined => {
  return attributes
    .find((attribute): attribute is JsxAttribute => {
      if (attribute.type !== 'JSXAttribute') {
        return false;
      }

      const name = elementNameOf(attribute.name);

      return names.includes(name);
    });
};

export const hasProp = (attributes: JsxAttributeLike[], names: readonly string[]): boolean => {
  return findProp(attributes, names) !== undefined;
};

const BARE_ATTRIBUTE: JsxAttributeValue = {
  type: 'Literal',
  value: true,
};

const isConstAssertion = ({ type, typeAnnotation }: JsxExpression): boolean => {
  const typeName = typeAnnotation?.typeName;

  return type === 'TSAsExpression' && typeName !== undefined && isIdentifierNamed(typeName, 'const');
};

const isNull = (expression: JsxExpression): boolean => {
  return expression.type === 'Literal' && expression.value === null;
};

// What an expression comes to, as written. A `null` arm of a ternary sets nothing, so it is left out.
export const outcomesOf = (expression: JsxExpression): JsxExpression[] => {
  if (isConstAssertion(expression)) {
    const asserted = mustFind(expression.expression);

    return outcomesOf(asserted);
  }

  if (expression.type === 'ConditionalExpression') {
    const arms = [mustFind(expression.consequent), mustFind(expression.alternate)];

    return arms
      .flatMap(outcomesOf)
      .filter((outcome) => {
        return !isNull(outcome);
      });
  }

  if (expression.type === 'TemplateLiteral' && expression.quasis?.length === 1) {
    const [text] = expression.quasis;

    const literal = {
      type: 'Literal',
      value: text?.value.cooked,
    };
    const outcomes = [literal];

    return outcomes;
  }

  const outcomes = [expression];

  return outcomes;
};

export const attributeOutcomesOf = (attribute: JsxAttribute): JsxExpression[] => {
  const value = attribute.value ?? BARE_ATTRIBUTE;
  const written = value.type === 'JSXExpressionContainer' ? mustFind(value.expression) : value;

  return outcomesOf(written);
};

// `undefined` where the source does not state one value: a runtime value is unreadable rather than absent.
export const literalValueOf = (attribute: JsxAttribute): LiteralValue => {
  const [outcome, ...others] = attributeOutcomesOf(attribute);

  return outcome?.type === 'Literal' && others.length === 0 ? outcome.value : undefined;
};

export const keyNameOf = (property: JsxProperty): string | undefined => {
  if (property.computed || !property.key) {
    return undefined;
  }

  if (property.key.type === 'Identifier') {
    return property.key.name;
  }

  // A key that is neither computed nor an identifier is a literal, and only a string one names a key.
  return typeof property.key.value === 'string' ? property.key.value : undefined;
};

// A runtime value counts as hidden: staying quiet beats reporting an element that is hidden.
export const isHidden = (attributes: JsxAttributeLike[]): boolean => {
  const hidden = findProp(attributes, HIDDEN_PROPS);

  if (hidden && literalValueOf(hidden) !== false) {
    return true;
  }

  const important = findProp(attributes, ['importantForAccessibility']);

  return important !== undefined && literalValueOf(important) === 'no-hide-descendants';
};

const isElementNode = (node: TypedNode): node is TypedNode & JsxElement => {
  return 'openingElement' in node;
};

// Only a direct call reaches the empty arm.
export const asElement = (node: TypedNode): JsxElement => {
  return isElementNode(node) ? node : {};
};

export const openingOf = (node: JsxChild | JsxElement): JsxOpeningElement => {
  return node.openingElement ?? {};
};

// A parse always hands over an array here; written down once rather than as an unreachable `?? []` per rule.
export const elementAttributesOf = (element: JsxChild | JsxElement): JsxAttributeLike[] => {
  return openingOf(element).attributes ?? [];
};

export const propertiesOf = (expression: JsxExpression): JsxProperty[] => {
  return expression.properties ?? [];
};

export const elementsOf = (expression: JsxExpression): (JsxExpression | null)[] => {
  return expression.elements ?? [];
};

export const isInteractive = (
  element: JsxChild | JsxElement,
  components: readonly string[],
): boolean => {
  const name = elementNameOf(openingOf(element).name);

  if (components.includes(name)) {
    return true;
  }

  const attributes = elementAttributesOf(element);

  return hasProp(attributes, TOUCH_HANDLER_PROPS);
};

const includesAll: ElementTest = () => {
  return true;
};

// The elements a `{}` can render through `&&`, `||`, `??` and `?:`. A call or a variable is not followed.
const renderedBy = (expression: JsxExpression | undefined, includes: ElementTest): JsxChild[] => {
  if (expression?.type === 'JSXElement') {
    const element: JsxChild = {
      type: expression.type,
      openingElement: expression.openingElement,
      children: expression.children,
    };

    const subtree = [element, ...descendantElements(element, includes)];

    return includes(element) ? subtree : [];
  }

  if (expression?.type === 'JSXFragment') {
    return descendantElements({
      type: expression.type,
      children: expression.children,
    }, includes);
  }

  if (expression?.type === 'LogicalExpression') {
    const rendered = [...renderedBy(expression.left, includes), ...renderedBy(expression.right, includes)];

    return rendered;
  }

  if (expression?.type === 'ConditionalExpression') {
    const rendered = [...renderedBy(expression.consequent, includes), ...renderedBy(expression.alternate, includes)];

    return rendered;
  }

  return [];
};

// An element `includes` turns down is left out with everything below it.
export const descendantElements = (
  node: JsxChild | JsxElement,
  includes: ElementTest = includesAll,
): JsxChild[] => {
  return (node.children ?? NO_CHILDREN)
    .flatMap((child) => {
      if (child.type === 'JSXElement') {
        const subtree = [child, ...descendantElements(child, includes)];

        return includes(child) ? subtree : [];
      }

      return child.type === 'JSXExpressionContainer'
        ? renderedBy(child.expression, includes)
        : descendantElements(child, includes);
    });
};
