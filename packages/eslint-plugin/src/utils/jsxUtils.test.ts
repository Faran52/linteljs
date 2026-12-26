import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  asElement,
  attributeOutcomesOf,
  attributesOf,
  descendantElements,
  elementAttributesOf,
  elementNameOf,
  elementsOf,
  findProp,
  hasProp,
  hasSpread,
  isHidden,
  isInteractive,
  keyNameOf,
  literalValueOf,
  openingOf,
  outcomesOf,
  propertiesOf,
  TOUCHABLE_COMPONENTS,
} from './jsxUtils.ts';

describe('attributesOf', () => {
  it.each([
    ['a node carrying no attributes', { type: 'Identifier' }],
    ['attributes that are not a list', {
      type: 'JSXOpeningElement',
      attributes: 'accessible',
    }],
  ])('declines %s', (_label, value) => {
    const attributes = attributesOf(value);
    expect(attributes).toEqual([]);
  });

  it('answers the list on a real opening element', () => {
    const attributes = [{ type: 'JSXSpreadAttribute' } as const];
    const node = {
      type: 'JSXOpeningElement',
      attributes,
    };

    const nodeAttributes = attributesOf(node);
    expect(nodeAttributes).toBe(attributes);
  });
});

describe('asElement', () => {
  it('hands back a node that has an opening element', () => {
    const element = {
      type: 'JSXElement',
      openingElement: { type: 'JSXOpeningElement' },
    };

    const actual = asElement(element);
    expect(actual).toBe(element);
  });

  it('declines a node with no opening element', () => {
    const actual = asElement({ type: 'Identifier' });
    expect(actual).toEqual({});
  });
});

describe('openingOf', () => {
  it('reads an element with no opening element as an empty one', () => {
    const opening = openingOf({});
    expect(opening).toEqual({});
  });
});

describe('elementNameOf', () => {
  it('answers an empty string for a missing name', () => {
    const elementName = elementNameOf(undefined);
    expect(elementName).toBe('');
  });

  it('reads a plain identifier', () => {
    const elementName = elementNameOf({
      type: 'JSXIdentifier',
      name: 'Pressable',
    });

    expect(elementName).toBe('Pressable');
  });

  it('reads the last part of a qualified name', () => {
    const elementName = elementNameOf({
      type: 'JSXMemberExpression',
      property: {
        type: 'JSXIdentifier',
        name: 'Image',
      },
    });

    expect(elementName).toBe('Image');
  });

  it('reads the local half of a namespaced name', () => {
    const elementName = elementNameOf({
      type: 'JSXNamespacedName',
      name: {
        type: 'JSXIdentifier',
        name: 'rect',
      },
    });

    expect(elementName).toBe('rect');
  });
});

describe('findProp', () => {
  const spread = { type: 'JSXSpreadAttribute' } as const;
  const accessible = {
    type: 'JSXAttribute',
    name: {
      type: 'JSXIdentifier',
      name: 'accessible',
    },
  } as const;

  it('skips a spread when looking for a named prop', () => {
    const prop = findProp([spread, accessible], ['accessible']);
    expect(prop).toBe(accessible);
  });

  it('answers undefined when no name matches', () => {
    const prop = findProp([spread, accessible], ['accessibilityLabel']);
    expect(prop).toBeUndefined();
    const actual = hasProp([spread, accessible], ['accessibilityLabel']);
    expect(actual).toBe(false);
  });

  it('never answers a spread, whatever the names asked for', () => {
    const prop = findProp([spread], ['']);
    expect(prop).toBeUndefined();
  });

  it('sees a spread', () => {
    const withoutSpread = hasSpread([accessible]);
    expect(withoutSpread).toBe(false);
    const withSpread = hasSpread([accessible, spread]);
    expect(withSpread).toBe(true);
  });
});

describe('literalValueOf', () => {
  const named = {
    type: 'JSXIdentifier',
    name: 'accessible',
  } as const;

  it('reads a bare attribute as true', () => {
    const literal = literalValueOf({
      type: 'JSXAttribute',
      name: named,
    });

    expect(literal).toBe(true);
  });

  it('reads a string attribute', () => {
    const literal = literalValueOf({
      type: 'JSXAttribute',
      name: named,
      value: {
        type: 'Literal',
        value: 'yes',
      },
    });

    expect(literal).toBe('yes');
  });

  it('reads a literal inside braces', () => {
    const literal = literalValueOf({
      type: 'JSXAttribute',
      name: named,
      value: {
        type: 'JSXExpressionContainer',
        expression: {
          type: 'Literal',
          value: false,
        },
      },
    });

    expect(literal).toBe(false);
  });

  it('answers undefined for a value computed at runtime', () => {
    const literal = literalValueOf({
      type: 'JSXAttribute',
      name: named,
      value: {
        type: 'JSXExpressionContainer',
        expression: {
          type: 'Identifier',
          name: 'flag',
        },
      },
    });

    expect(literal).toBeUndefined();
  });
});

describe('outcomesOf', () => {
  const no = {
    type: 'Literal',
    value: 'no',
  };
  const yes = {
    type: 'Literal',
    value: 'yes',
  };
  const nothing = {
    type: 'Literal',
    value: null,
  };

  it('reads both arms of a ternary, nested ones included, less a null arm', () => {
    const nested = {
      type: 'ConditionalExpression',
      consequent: nothing,
      alternate: yes,
    };
    const outcomes = outcomesOf({
      type: 'ConditionalExpression',
      consequent: no,
      alternate: nested,
    });

    const expected = [no, yes];
    expect(outcomes).toEqual(expected);
  });

  it('reads through `as const` and through no other type', () => {
    const constant = {
      type: 'TSAsExpression',
      expression: yes,
      typeAnnotation: {
        typeName: {
          type: 'Identifier',
          name: 'const',
        },
      },
    };
    const cast = {
      type: 'TSAsExpression',
      expression: yes,
      typeAnnotation: {},
    };
    const satisfied = {
      ...constant,
      type: 'TSSatisfiesExpression',
    };

    const constantOutcomes = outcomesOf(constant);
    const castOutcomes = outcomesOf(cast);
    const satisfiedOutcomes = outcomesOf(satisfied);
    expect(constantOutcomes).toEqual([yes]);
    expect(castOutcomes).toEqual([cast]);
    expect(satisfiedOutcomes).toEqual([satisfied]);
  });

  it('reads a template literal with nothing computed in it as its text', () => {
    const text = { value: { cooked: 'yes' } };
    const computed = {
      type: 'TemplateLiteral',
      quasis: [text, text],
    };

    const fixedOutcomes = outcomesOf({
      type: 'TemplateLiteral',
      quasis: [text],
    });
    const computedOutcomes = outcomesOf(computed);
    expect(fixedOutcomes).toEqual([yes]);
    expect(computedOutcomes).toEqual([computed]);
  });

  it('keeps a null that is the whole value', () => {
    const outcomes = outcomesOf(nothing);
    expect(outcomes).toEqual([nothing]);
  });

  it('reads an attribute of two values as no one literal', () => {
    const attribute = {
      type: 'JSXAttribute',
      name: {
        type: 'JSXIdentifier',
        name: 'accessible',
      },
      value: {
        type: 'JSXExpressionContainer',
        expression: {
          type: 'ConditionalExpression',
          consequent: yes,
          alternate: no,
        },
      },
    } as const;

    const outcomes = attributeOutcomesOf(attribute);
    const literal = literalValueOf(attribute);
    expect(outcomes).toEqual([yes, no]);
    expect(literal).toBeUndefined();
  });

  it('reads an attribute whose arms are both null as no literal', () => {
    const literal = literalValueOf({
      type: 'JSXAttribute',
      name: {
        type: 'JSXIdentifier',
        name: 'accessible',
      },
      value: {
        type: 'JSXExpressionContainer',
        expression: {
          type: 'ConditionalExpression',
          consequent: nothing,
          alternate: nothing,
        },
      },
    });

    expect(literal).toBeUndefined();
  });
});

describe('keyNameOf', () => {
  it.each([
    ['a spread with no key', { type: 'SpreadElement' }],
    ['a computed key', {
      type: 'Property',
      computed: true,
      key: {
        type: 'Identifier',
        name: 'disabled',
      },
    }],
    ['a key that is not a string', {
      type: 'Property',
      key: {
        type: 'Literal',
        value: 1,
      },
    }],
  ])('names nothing for %s', (_label, property) => {
    const keyName = keyNameOf(property);
    expect(keyName).toBeUndefined();
  });

  it('reads an identifier key', () => {
    const keyName = keyNameOf({
      type: 'Property',
      key: {
        type: 'Identifier',
        name: 'disabled',
      },
    });

    expect(keyName).toBe('disabled');
  });

  it('reads a string-literal key', () => {
    const keyName = keyNameOf({
      type: 'Property',
      key: {
        type: 'Literal',
        value: 'disabled',
      },
    });

    expect(keyName).toBe('disabled');
  });
});

describe('isHidden', () => {
  it.each([
    [
      'a bare aria-hidden',
      undefined,
      true,
    ],
    [
      'aria-hidden={false}',
      {
        type: 'JSXExpressionContainer',
        expression: {
          type: 'Literal',
          value: false,
        },
      },
      false,
    ],
  ])('reads %s', (_label, value, hidden) => {
    const valueField = { value };
    const answered = isHidden([{
      type: 'JSXAttribute',
      name: {
        type: 'JSXIdentifier',
        name: 'aria-hidden',
      },
      ...value === undefined ? {} : valueField,
    }]);

    expect(answered).toBe(hidden);
  });

  it('reads importantForAccessibility=no-hide-descendants as hidden', () => {
    const hidden = isHidden([{
      type: 'JSXAttribute',
      name: {
        type: 'JSXIdentifier',
        name: 'importantForAccessibility',
      },
      value: {
        type: 'Literal',
        value: 'no-hide-descendants',
      },
    }]);

    expect(hidden).toBe(true);
  });

  it('leaves the other importantForAccessibility values alone', () => {
    const hidden = isHidden([{
      type: 'JSXAttribute',
      name: {
        type: 'JSXIdentifier',
        name: 'importantForAccessibility',
      },
      value: {
        type: 'Literal',
        value: 'yes',
      },
    }]);

    expect(hidden).toBe(false);
  });
});

describe('the array accessors', () => {
  it('reads an element with no opening element as having no attributes', () => {
    const elementAttributes = elementAttributesOf({ type: 'JSXElement' });
    expect(elementAttributes).toEqual([]);
  });

  it('reads an expression with no properties as having none', () => {
    const properties = propertiesOf({ type: 'Identifier' });
    expect(properties).toEqual([]);
  });

  it('reads an expression with no elements as having none', () => {
    const elements = elementsOf({ type: 'Identifier' });
    expect(elements).toEqual([]);
  });
});

describe('descendantElements', () => {
  it('lists the elements at every depth and nothing else', () => {
    const inner = { type: 'JSXElement' };
    const outer = {
      type: 'JSXElement',
      children: [{
        type: 'JSXText',
        value: 'label',
      }, inner],
    };
    const fragment = {
      type: 'JSXFragment',
      children: [{ type: 'JSXExpressionContainer' }, outer],
    };

    const descendants = descendantElements({
      type: 'JSXElement',
      children: [fragment],
    });

    const expected = [outer, inner];
    expect(descendants).toEqual(expected);
  });
});

describe('descendantElements through an expression', () => {
  it('leaves out an element the test turns down, with everything below it', () => {
    const kept = { type: 'JSXElement' };
    const dropped = {
      type: 'JSXElement',
      openingElement: {},
      children: [kept],
    };
    const container = {
      type: 'JSXExpressionContainer',
      expression: dropped,
    };
    const parent = {
      type: 'JSXElement',
      children: [
        dropped,
        container,
        kept,
      ],
    };

    const descendants = descendantElements(parent, ({ openingElement }) => {
      return openingElement === undefined;
    });
    expect(descendants).toEqual([kept]);
  });

  it('follows the branches of a logical or conditional expression, and nothing else', () => {
    const left = { type: 'JSXElement' };
    const right = { type: 'JSXElement' };
    const consequent = { type: 'JSXElement' };
    const alternate = { type: 'JSXElement' };
    const logical = {
      type: 'LogicalExpression',
      left,
      right,
    };
    const conditional = {
      type: 'ConditionalExpression',
      consequent,
      alternate,
    };
    const call = { type: 'CallExpression' };

    const expressions = [
      logical,
      conditional,
      call,
    ];
    const children = expressions
      .map((expression) => {
        const container = {
          type: 'JSXExpressionContainer',
          expression,
        };

        return container;
      });
    const descendants = descendantElements({
      type: 'JSXElement',
      children,
    });

    const expected = [
      left,
      right,
      consequent,
      alternate,
    ];
    expect(descendants).toEqual(expected);
  });

  it('lists the elements inside a fragment an expression renders, not the fragment', () => {
    const inner = { type: 'JSXElement' };
    const fragment = {
      type: 'JSXFragment',
      children: [{
        type: 'JSXText',
        value: 'label',
      }, inner],
    };

    const descendants = descendantElements({
      type: 'JSXElement',
      children: [{
        type: 'JSXExpressionContainer',
        expression: fragment,
      }],
    });

    const expected = [inner];
    expect(descendants).toEqual(expected);
  });
});

describe('isInteractive', () => {
  it('reads an element with neither a known name nor a handler as inert', () => {
    const actual = isInteractive({ type: 'JSXElement' }, ['Pressable']);
    expect(actual).toBe(false);
  });

  it('reads an element named as a known component as interactive', () => {
    const element = {
      type: 'JSXElement',
      openingElement: {
        name: {
          type: 'JSXIdentifier',
          name: 'Pressable',
        },
      },
    };

    const actual = isInteractive(element, ['Pressable']);
    expect(actual).toBe(true);
  });

  it.each([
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
  ])('counts %s among the components that take a touch', (name) => {
    const element = {
      type: 'JSXElement',
      openingElement: {
        name: {
          type: 'JSXIdentifier',
          name,
        },
      },
    };

    const actual = isInteractive(element, TOUCHABLE_COMPONENTS);
    expect(actual).toBe(true);
  });
});
