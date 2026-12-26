import {
  FUNCTION_TYPES,
  isIdentifierNamed,
  type MaybeNamedNode,
  mustFind,
  type RuleNode,
  type TypedNode,
} from '../../../utils/ruleUtils.ts';

const MOCK_OBJECTS = [
  'jest',
  'vi',
  'vitest',
];

const IMPLEMENTATION_SETTERS = [
  'mockImplementation',
  'mockImplementationOnce',
  'withImplementation',
];

const FACTORY_SETTERS = ['doMock', 'mock'];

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

const isNamedIn = (node: TypedNode & MaybeNamedNode, names: string[]): boolean => {
  return names
    .some((name) => {
      return isIdentifierNamed(node, name);
    });
};

// The node with every wrapper around it.
const outermostIn = (node: RuleNode, wrappers: Set<string>): RuleNode => {
  const parent = mustFind(node.parent);

  return wrappers.has(parent.type) ? outermostIn(parent, wrappers) : node;
};

// A script may return from its top level.
const enclosingFunctionOf = (node: RuleNode): RuleNode => {
  if (node.type === 'Program' || FUNCTION_TYPES.has(node.type)) {
    return node;
  }

  const parent = mustFind(node.parent);

  return enclosingFunctionOf(parent);
};

const isMockFactory = (fn: RuleNode): boolean => {
  const { parent } = fn;

  if (parent?.type !== 'CallExpression' || parent.callee.type !== 'MemberExpression') {
    return false;
  }

  const [, factory]: object[] = parent.arguments;

  const { object, property } = parent.callee;

  return factory === fn
    && isNamedIn(property, FACTORY_SETTERS)
    && isNamedIn(object, MOCK_OBJECTS);
};

// What a `vi.mock` factory returns, or a property of it: the module's own code may call it with `new`.
const isMockedExport = (node: RuleNode): boolean => {
  const result = outermostIn(node, RESULT_WRAPPERS);
  const parent = mustFind(result.parent);

  if (parent.type === 'ArrowFunctionExpression') {
    return isMockFactory(parent);
  }

  if (parent.type !== 'ReturnStatement') {
    return false;
  }

  const enclosing = enclosingFunctionOf(parent);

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

  if (implementation !== node) {
    return false;
  }

  return isNamedIn(property, IMPLEMENTATION_SETTERS)
    || (isIdentifierNamed(property, 'fn') && isNamedIn(object, MOCK_OBJECTS));
};

export const isMockValue = (node: RuleNode): boolean => {
  return isMockImplementation(node) || isMockedExport(node);
};

// An arrow has no `prototype` and cannot be constructed.
export const isClassUse = (identifier: RuleNode): boolean => {
  const node = outermostIn(identifier, TYPE_WRAPPERS);
  const parent = mustFind(node.parent);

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
