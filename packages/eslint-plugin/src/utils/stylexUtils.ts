import {
  isIdentifierNamed,
  mustFind,
  type RuleNode,
} from './ruleUtils.ts';

// StyleX takes a dynamic style only as `(x) => ({ ... })`; a block body fails its build.
export const isStylexStyle = (fn: RuleNode): boolean => {
  const property = mustFind(fn.parent);

  if (property.type !== 'Property') {
    return false;
  }

  const styles = mustFind(property.parent);
  const call = mustFind(styles.parent);

  return call.type === 'CallExpression'
    && call.callee.type === 'MemberExpression'
    && isIdentifierNamed(call.callee.object, 'stylex')
    && isIdentifierNamed(call.callee.property, 'create');
};
