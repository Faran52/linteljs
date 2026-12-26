import {
  isIdentifierNamed,
  mustFind,
  type RuleNode,
} from '../../../utils/ruleUtils.ts';

const MOCK_OBJECTS = new Set([
  'jest',
  'vi',
  'vitest',
]);

const IMPLEMENTATION_SETTERS = new Set([
  'mockImplementation',
  'mockImplementationOnce',
  'withImplementation',
]);

const TYPE_WRAPPERS = new Set([
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
  'TSTypeAssertion',
]);

// A mock called with `new` constructs its implementation, and nothing at the mock says whether one is.
export const isMockImplementation = (node: RuleNode): boolean => {
  const parent = mustFind(node.parent);

  if (parent.type !== 'CallExpression' || parent.callee.type !== 'MemberExpression') {
    return false;
  }

  // Widened, not cast: an ESTree child and a rule node share no type to compare by.
  const [implementation]: object[] = parent.arguments;

  const { object, property } = parent.callee;

  if (implementation !== node || property.type !== 'Identifier') {
    return false;
  }

  return IMPLEMENTATION_SETTERS.has(property.name)
    || (property.name === 'fn' && object.type === 'Identifier' && MOCK_OBJECTS.has(object.name));
};

// An arrow has no `prototype` and cannot be constructed.
export const isClassUse = (identifier: RuleNode): boolean => {
  let node = identifier;
  let parent = mustFind(node.parent);

  while (TYPE_WRAPPERS.has(parent.type)) {
    node = parent;
    parent = mustFind(node.parent);
  }

  const used: object = node;

  switch (parent.type) {
    case 'NewExpression':
      return parent.callee === used;
    case 'ClassDeclaration':

    case 'ClassExpression': {
      const extended: object | null | undefined = parent.superClass;

      return extended === used;
    }

    case 'MemberExpression':
      return parent.property !== used && isIdentifierNamed(parent.property, 'prototype');
    default:
      return isMockImplementation(node);
  }
};
