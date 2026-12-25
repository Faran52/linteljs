import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import { isShare } from '@assemble/utils/shareUtils';
import { MANIFEST } from '@reconcile/run/standard/constants';
import { type World } from '@reconcile/types';

import { OLD_LINT_CONFIG } from '../constants';

// An eslintrc config stays where it is, and extends packages the run may have removed.
export const oldLintConfigNoticesOf = (world: World, tracked: readonly string[]): string[] => {
  const text = textOf(world.get(MANIFEST));
  const manifest = parsedAs(text, isShare);
  const files = tracked
    .filter((path) => {
      return OLD_LINT_CONFIG.test(path);
    });
  const field = manifest?.['eslintConfig'] === undefined ? [] : [`the eslintConfig field of ${MANIFEST}`];
  const found = [...files, ...field];
  const replaced = found.join(', ');
  const notice = `eslint.config.ts takes the place of ${replaced}, which may extend a package that is gone: carry over `
    + 'the rules you still want, then delete it.';
  const notices = found.length === 0 ? [] : [notice];

  return notices;
};
