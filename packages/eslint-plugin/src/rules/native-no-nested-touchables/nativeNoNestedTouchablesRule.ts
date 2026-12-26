import {
  asElement,
  descendantElements,
  elementAttributesOf,
  elementNameOf,
  findProp,
  hasProp,
  isHidden,
  isInteractive,
  type JsxElement,
  literalValueOf,
  openingOf,
  TOUCHABLE_COMPONENTS,
} from '../../utils/jsxUtils.ts';
import {
  createRule,
  optionsOf,
  type RuleNode,
} from '../../utils/ruleUtils.ts';

import type { Rule } from 'eslint';

interface Options {
  components: string[];
}

const isAnnounced = (element: JsxElement): boolean => {
  const attributes = elementAttributesOf(element);

  return !isHidden(attributes);
};

export const nativeNoNestedTouchables = createRule('native-no-nested-touchables', {
  meta: {
    type: 'problem',
    docs: {
      language: 'universal',
      recommended: false,
      description: 'Disallow controls inside a container marked accessible.',
    },
    messages: {
      nestedTouchable:
        'This container is one focus stop, so the {{name}} inside it cannot be reached. Move accessible onto it, '
        + 'or drop it from the container.',
    },
    schema: [{
      type: 'object',
      properties: {
        components: {
          type: 'array',
          items: { type: 'string' },
          default: [],
        },
      },
      additionalProperties: false,
    }],
  },
  create: (context) => {
    const { components } = optionsOf<Options>(context);
    const touchables = components === undefined ? TOUCHABLE_COMPONENTS : [...TOUCHABLE_COMPONENTS, ...components];

    const visitors: Rule.RuleListener = {
      JSXElement: (node: RuleNode) => {
        const element = asElement(node);
        const attributes = elementAttributesOf(element);
        const accessible = findProp(attributes, ['accessible']);

        // A value computed at runtime may be false, and reporting needs certainty.
        if (!accessible || literalValueOf(accessible) !== true) {
          return;
        }

        // The actions put the inner controls back within a screen reader's reach.
        if (hasProp(attributes, ['accessibilityActions']) && hasProp(attributes, ['onAccessibilityAction'])) {
          return;
        }

        const nested = descendantElements(element, isAnnounced)
          .find((descendant) => {
            return isInteractive(descendant, touchables);
          });

        if (nested) {
          context.report({
            node,
            messageId: 'nestedTouchable',
            data: { name: elementNameOf(openingOf(nested).name) },
          });
        }
      },
    };

    return visitors;
  },
});
