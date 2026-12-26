import {
  FUNCTION_TYPES,
  isIdentifierNamed,
  type MemberExpressionNode,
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

const FACTORY_SETTERS = new Set(['doMock', 'mock']);

const TYPE_WRAPPERS = new Set([
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
  'TSTypeAssertion',
]);

// What the returned value of a factory may sit in.
const RESULT_WRAPPERS = new Set([
  ...TYPE_WRAPPERS,
  'ObjectExpression',
  'Property',
]);

const isMockObject = (object: MemberExpressionNode['object']): boolean => {
  return object.type === 'Identifier' && MOCK_OBJECTS.has(object.name);
};

const isMockFactory = (fn: RuleNode): boolean => {
  const { parent } = fn;

  if (parent?.type !== 'CallExpression' || parent.callee.type !== 'MemberExpression') {
    return false;
  }

  const [, factory]: object[] = parent.arguments;

  const { object, property } = parent.callee;

  if (factory !== fn || property.type !== 'Identifier') {
    return false;
  }

  return FACTORY_SETTERS.has(property.name) && isMockObject(object);
};

// What a `vi.mock` factory returns, or a property of it: the module's own code may call it with `new`.
const isMockedExport = (node: RuleNode): boolean => {
  let parent = mustFind(node.parent);

  while (RESULT_WRAPPERS.has(parent.type)) {
    parent = mustFind(parent.parent);
  }

  if (parent.type === 'ArrowFunctionExpression') {
    return isMockFactory(parent);
  }

  if (parent.type !== 'ReturnStatement') {
    return false;
  }

  let enclosing: RuleNode = parent;

  // A script may return from its top level.
  while (enclosing.type !== 'Program' && !FUNCTION_TYPES.has(enclosing.type)) {
    enclosing = mustFind(enclosing.parent);
  }

  return isMockFactory(enclosing);
};

// A mock called with `new` constructs its implementation, and nothing at the mock says whether one is.
const isMockImplementation = (node: RuleNode): boolean => {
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
    || (property.name === 'fn' && isMockObject(object));
};

export const isMockValue = (node: RuleNode): boolean => {
  return isMockImplementation(node) || isMockedExport(node);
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
    case 'BinaryExpression':
      return parent.operator === 'instanceof' && parent.right === used;
    default:
      return isMockValue(node);
  }
};
