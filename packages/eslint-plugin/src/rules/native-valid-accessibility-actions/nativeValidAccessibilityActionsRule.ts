import {
  attributeOutcomesOf,
  attributesOf,
  elementsOf,
  findProp,
  hasSpread,
  type JsxExpression,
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

// From react-native 0.87.1; any other name is read out verbatim.
const STANDARD_ACTIONS = [
  'activate',
  'decrement',
  'escape',
  'increment',
  'longpress',
  'magicTap',
];

const ACTION_KEYS = ['name', 'label'];

const NOT_ARRAY_TYPES = [
  'JSXElement',
  'Literal',
  'ObjectExpression',
];

export const nativeValidAccessibilityActions = createRule('native-valid-accessibility-actions', {
  meta: {
    type: 'problem',
    docs: {
      language: 'universal',
      recommended: false,
      description: 'Require accessibilityActions and onAccessibilityAction to be declared together and well formed.',
    },
    messages: {
      actionsNeedHandler: 'accessibilityActions without onAccessibilityAction offers actions nothing can perform.',
      handlerNeedsActions: 'onAccessibilityAction without accessibilityActions is never called.',
      notAnArray: 'accessibilityActions takes an array of actions.',
      emptyActions: 'An empty accessibilityActions array offers no action. Remove it, or list one.',
      actionNeedsName: 'Every accessibilityActions entry needs a name, which is what the handler switches on.',
      customActionNeedsLabel:
        'The custom action {{name}} has no label, so a screen reader announces the raw name instead.',
      unknownActionKey: 'accessibilityActions entries take name and label only, so {{key}} is dropped.',
    },
    schema: [],
  },
  create: (context) => {
    const reportAction = (node: RuleNode, action: JsxExpression): void => {
      const properties = propertiesOf(action);
      const keys = properties.map(keyNameOf);
      const named = properties
        .find((property) => {
          return keyNameOf(property) === 'name';
        });

      for (const key of keys) {
        if (key !== undefined && !ACTION_KEYS.includes(key)) {
          context.report({
            node,
            messageId: 'unknownActionKey',
            data: { key },
          });
        }
      }

      // A spread or a computed key may carry the name or the label.
      if (keys.includes(undefined)) {
        return;
      }

      if (!named) {
        context.report({
          node,
          messageId: 'actionNeedsName',
        });

        return;
      }

      if (keys.includes('label')) {
        return;
      }

      const written = mustFind(named.value);

      for (const { value } of outcomesOf(written)) {
        if (typeof value === 'string' && !STANDARD_ACTIONS.includes(value)) {
          context.report({
            node,
            messageId: 'customActionNeedsLabel',
            data: { name: value },
          });
        }
      }
    };

    const reportActions = (node: RuleNode, actions: JsxExpression): void => {
      if (NOT_ARRAY_TYPES.includes(actions.type)) {
        context.report({
          node,
          messageId: 'notAnArray',
        });

        return;
      }

      if (actions.type !== 'ArrayExpression') {
        return;
      }

      const elements = elementsOf(actions);

      if (elements.length === 0) {
        context.report({
          node,
          messageId: 'emptyActions',
        });
      }

      const entries = elements
        .filter((element) => {
          return element !== null;
        })
        .flatMap(outcomesOf);

      for (const entry of entries) {
        if (entry.type === 'ObjectExpression') {
          reportAction(node, entry);
        }
      }
    };

    const visitors: Rule.RuleListener = {
      JSXOpeningElement: (node: RuleNode) => {
        const attributes = attributesOf(node);
        const actions = findProp(attributes, ['accessibilityActions']);
        const handler = findProp(attributes, ['onAccessibilityAction']);

        // Either half may arrive through the spread.
        if (!hasSpread(attributes) && Boolean(actions) !== Boolean(handler)) {
          context.report({
            node,
            messageId: actions ? 'actionsNeedHandler' : 'handlerNeedsActions',
          });

          return;
        }

        if (!actions) {
          return;
        }

        for (const outcome of attributeOutcomesOf(actions)) {
          reportActions(node, outcome);
        }
      },
    };

    return visitors;
  },
});
