import * as stylex from '@stylexjs/stylex';

import type { StyleXStyles } from '@stylexjs/stylex';

export const spread = (style: StyleXStyles) => {
  return stylex.props(style);
};
