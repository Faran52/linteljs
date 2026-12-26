import {
  attributeOutcomesOf,
  attributesOf,
  findProp,
  type JsxProperty,
  keyNameOf,
  outcomesOf,
  propertiesOf,
} from '../../utils/jsxUtils.ts';
import {
  createRule,
  mustFind,
  type RuleNode,
} from '../../utils/ruleUtils.ts';

import type { Rule } from 'eslint';

// From react-native 0.87.1; a key outside this set is dropped silently.
const STATE_KEYS = [
  'busy',
  'checked',
  'disabled',
  'expanded',
  'selected',
];

const NOT_OBJECT_TYPES = [
  'ArrayExpression',
  'JSXElement',
  'Literal',
];

export const nativeValidAccessibilityState = createRule('native-valid-accessibility-state', {
  meta: {
    type: 'problem',
    docs: {
      language: 'universal',
      recommended: false,
      description: 'Require accessibilityState to be an object of the keys React Native reads.',
    },
    messages: {
      notAnObject: 'accessibilityState takes an object, so this value is dropped.',
      unknownStateKey: 'accessibilityState has no {{key}} key, so this entry is dropped.',
      badStateValue: 'accessibilityState.{{key}} takes a boolean.',
      badCheckedValue: "accessibilityState.checked takes a boolean or the string 'mixed'.",
    },
    schema: [],
  },
  create: (context) => {
    const reportProperty = (node: RuleNode, property: JsxProperty): void => {
      const key = keyNameOf(property);

      if (key === undefined) {
        return;
      }

      if (!STATE_KEYS.includes(key)) {
        context.report({
          node,
          messageId: 'unknownStateKey',
          data: { key },
        });

        return;
      }

      const written = mustFind(property.value);

      for (const { type, value } of outcomesOf(written)) {
        if (type !== 'Literal' || typeof value === 'boolean') {
          continue;
        }

        if (key !== 'checked') {
          context.report({
            node,
            messageId: 'badStateValue',
            data: { key },
          });
        }
        else if (value !== 'mixed') {
          context.report({
            node,
            messageId: 'badCheckedValue',
          });
        }
      }
    };

    const visitors: Rule.RuleListener = {
      JSXOpeningElement: (node: RuleNode) => {
        const attribute = findProp(attributesOf(node), ['accessibilityState']);

        if (!attribute) {
          return;
        }

        for (const state of attributeOutcomesOf(attribute)) {
          if (NOT_OBJECT_TYPES.includes(state.type)) {
            context.report({
              node,
              messageId: 'notAnObject',
            });
          }

          for (const property of propertiesOf(state)) {
            reportProperty(node, property);
          }
        }
      },
    };

    return visitors;
  },
});
