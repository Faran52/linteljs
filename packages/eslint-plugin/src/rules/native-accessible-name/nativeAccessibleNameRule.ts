import {
  asElement,
  elementAttributesOf,
  elementNameOf,
  findProp,
  hasProp,
  hasSpread,
  HINT_PROPS,
  isHidden,
  LABEL_PROPS,
  literalValueOf,
  openingOf,
  TOUCHABLE_COMPONENTS,
} from '../../utils/jsxUtils.ts';
import {
  createRule,
  mustFind,
  optionsOf,
  type RuleNode,
} from '../../utils/ruleUtils.ts';

import {
  hasName,
  hasNameInside,
  isEmptyLabel,
  nativeNameOf,
} from './utils/nameUtils.ts';

import type { Rule } from 'eslint';

interface Options {
  components: string[];
}

export const nativeAccessibleName = createRule('native-accessible-name', {
  meta: {
    type: 'problem',
    docs: {
      language: 'universal',
      recommended: false,
      description: 'Require an accessible name on React Native elements that are announced.',
    },
    messages: {
      interactiveNeedsName:
        '{{name}} can be operated but is announced with no name. Add an accessibilityLabel, or text inside it.',
      hintNeedsName:
        'accessibilityHint has no name to follow. A hint is read after the label, not instead of one.',
      emptyName:
        'An empty accessibilityLabel clears this name rather than setting one. Remove it, or give it text.',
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

    const visitors: Rule.RuleListener = {
      JSXElement: (node: RuleNode) => {
        const element = asElement(node);
        const name = mustFind(openingOf(element).name);
        const scope = context.sourceCode.getScope(node);
        const nativeName = nativeNameOf(scope, name);
        const writtenName = elementNameOf(name);
        const isListed = components?.includes(writtenName) ?? false;
        const knownName = isListed ? writtenName : nativeName;

        // Any other component may set its name inside, where this rule cannot see.
        if (knownName === undefined) {
          return;
        }

        const attributes = elementAttributesOf(element);
        const accessible = findProp(attributes, ['accessible']);
        const isUnannounced = isHidden(attributes) || (accessible && literalValueOf(accessible) === false);

        // The name may arrive through the spread, so nothing here can be called missing.
        if (hasSpread(attributes) || isUnannounced) {
          return;
        }

        const label = findProp(attributes, LABEL_PROPS);

        if (label && isEmptyLabel(label)) {
          context.report({
            node,
            messageId: 'emptyName',
          });

          return;
        }

        // React Native builds a missing label from the text and labels underneath.
        if (hasName(attributes) || hasNameInside(element)) {
          return;
        }

        if (hasProp(attributes, HINT_PROPS)) {
          context.report({
            node,
            messageId: 'hintNeedsName',
          });

          return;
        }

        if (isListed || TOUCHABLE_COMPONENTS.includes(knownName)) {
          context.report({
            node,
            messageId: 'interactiveNeedsName',
            data: { name: writtenName },
          });
        }
      },
    };

    return visitors;
  },
});
