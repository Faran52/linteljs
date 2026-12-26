import { NO_CHILDREN } from '../../../constants.ts';
import {
  attributeOutcomesOf,
  elementAttributesOf,
  elementNameOf,
  findProp,
  type JsxAttribute,
  type JsxAttributeLike,
  type JsxElement,
  type JsxExpression,
  type JsxName,
  LABEL_PROPS,
  LABELLED_BY_PROPS,
  outcomesOf,
} from '../../../utils/jsxUtils.ts';
import {
  isIdentifierNamed,
  type MaybeNamedNode,
  mustFind,
  resolveVariable,
  type TypedNode,
} from '../../../utils/ruleUtils.ts';

import type { Scope } from 'eslint';

const NATIVE_SOURCE = 'react-native';

// React Native's `Button` builds its label from `title`, and its `Image` from `alt`.
const NAME_PROPS = [
  ...LABEL_PROPS,
  ...LABELLED_BY_PROPS,
  'alt',
  'title',
];

const NAME_PROPS_INSIDE = [...LABEL_PROPS, 'alt'];

const rootNameOf = (name: JsxName): string => {
  return name.object ? rootNameOf(name.object) : elementNameOf(name);
};

// The name react-native exports an element under, or `undefined` where it comes from anywhere else.
export const nativeNameOf = (scope: Scope.Scope, name: JsxName): string | undefined => {
  const rootName = rootNameOf(name);
  const definition = resolveVariable(scope, rootName)?.defs[0];

  if (definition?.type !== 'ImportBinding' || definition.parent.source.value !== NATIVE_SOURCE) {
    return undefined;
  }

  if (name.object) {
    return elementNameOf(name);
  }

  const { node } = definition;

  if (node.type !== 'ImportSpecifier') {
    return undefined;
  }

  // A name imported in quotes is a literal, which has no `name`.
  const imported: TypedNode & MaybeNamedNode = node.imported;

  return imported.name;
};

const isBlank = ({ value }: JsxExpression): boolean => {
  return typeof value === 'string' && value.trim() === '';
};

// Certain only: a value computed at runtime counts as a name.
const isNoName = (outcome: JsxExpression): boolean => {
  return isBlank(outcome)
    || isIdentifierNamed(outcome, 'undefined')
    || outcome.value === null;
};

const setsName = (attribute: JsxAttribute): boolean => {
  return !attributeOutcomesOf(attribute)
    .every(isNoName);
};

// An `undefined` label leaves the name to the text inside, where a blank one replaces it.
export const isEmptyLabel = (label: JsxAttribute): boolean => {
  return !setsName(label) && attributeOutcomesOf(label)
    .some(isBlank);
};

const hasNameFrom = (attributes: JsxAttributeLike[], props: string[]): boolean => {
  return props
    .some((prop) => {
      const attribute = findProp(attributes, [prop]);

      return attribute !== undefined && setsName(attribute);
    });
};

export const hasName = (attributes: JsxAttributeLike[]): boolean => {
  return hasNameFrom(attributes, NAME_PROPS);
};

const rendersName = (expression: JsxExpression): boolean => {
  return outcomesOf(expression)
    .some((outcome) => {
      if (outcome.type === 'JSXElement' || outcome.type === 'JSXFragment') {
        return isNamedElement(outcome);
      }

      if (outcome.type === 'LogicalExpression') {
        const sides = [mustFind(outcome.left), mustFind(outcome.right)];
        // The left side of `&&` is a condition, and renders nothing worth reading.
        const rendered = outcome.operator === '&&' ? sides.slice(1) : sides;

        return rendered.some(rendersName);
      }

      return outcome.type !== 'JSXEmptyExpression' && !isNoName(outcome);
    });
};

const isNamedElement = (element: JsxElement): boolean => {
  const attributes = elementAttributesOf(element);

  return hasNameFrom(attributes, NAME_PROPS_INSIDE) || hasNameInside(element);
};

export const hasNameInside = (element: JsxElement): boolean => {
  return (element.children ?? NO_CHILDREN)
    .some((child) => {
      if (child.type === 'JSXText') {
        return !isBlank(child);
      }

      // Generous on purpose: assuming an expression renders text costs a missed report, not a false one.
      return child.expression ? rendersName(child.expression) : isNamedElement(child);
    });
};
