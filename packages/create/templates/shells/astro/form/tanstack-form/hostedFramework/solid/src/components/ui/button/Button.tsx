import { styles } from './Button.styles';

import type { JSX } from '@solidjs/web';

export type ButtonSize = keyof typeof styles;

export interface ButtonProps {
  readonly children: JSX.Element;
  readonly onClick?: () => void;
  readonly type?: 'button' | 'submit';
  readonly disabled?: boolean;
  readonly size?: ButtonSize;
}

// `props` is read rather than destructured, or each value would be read once and never again.
export const Button = (props: ButtonProps): JSX.Element => {
  return (
    <button
      {...styles[props.size ?? 'md']}
      type={props.type ?? 'button'}
      disabled={props.disabled ?? false}
      onClick={() => {
        props.onClick?.();
      }}
    >
      {props.children}
    </button>
  );
};
