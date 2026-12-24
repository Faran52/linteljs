import * as stylex from '@stylexjs/stylex';

import { tokens } from '@styles/tokens.stylex';

const sheet = stylex.create({
  counter: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.625rem',
    alignItems: 'center',
    marginTop: '2rem',
    marginInline: 0,
    marginBottom: '0.625rem',
  },

  // Tabular with a floor on the width, so counting past nine does not move the button under the pointer.
  count: {
    minWidth: '2ch',
    fontFamily: tokens.fontMono,
    fontSize: '2rem',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 1.1,
    color: tokens.primary,
    textAlign: 'center',
  },

  // A control with no label is a puzzle: this says what the count is for.
  caption: {
    margin: 0,
    fontSize: tokens.textBody,
    color: tokens.faint,
  },

  // Longhand: StyleX refuses a shorthand a longhand elsewhere could contradict.
  button: {
    paddingBlock: '0.4375rem',
    paddingInline: '0.9375rem',
    fontSize: tokens.textUi,
    fontWeight: 540,
    color: tokens.primaryForeground,
    cursor: 'pointer',
    backgroundColor: tokens.primary,
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'transparent',
    borderRadius: tokens.radiusMd,
    opacity: {
      'default': 1,
      ':hover': 0.88,
    },
    transitionProperty: 'opacity',
    transitionDuration: tokens.motionFast,
    transitionTimingFunction: tokens.motionEase,
    outlineWidth: {
      'default': 0,
      ':focus-visible': '2px',
    },
    outlineStyle: {
      'default': 'none',
      ':focus-visible': 'solid',
    },
    outlineColor: {
      'default': 'transparent',
      ':focus-visible': tokens.ring,
    },
    outlineOffset: '2px',
  },
});

export const styles = {
  counter: stylex.props(sheet.counter),
  count: stylex.props(sheet.count),
  caption: stylex.props(sheet.caption),
  button: stylex.props(sheet.button),
};
