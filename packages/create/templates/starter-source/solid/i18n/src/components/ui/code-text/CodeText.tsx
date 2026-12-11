import { For } from 'solid-js';

import type { JSX } from '@solidjs/web';

export interface CodeTextProps {
  readonly text: string;
}

// A translation marks each command `<code>`: split here, so no message is rendered as HTML.
export const CodeText = (props: CodeTextProps): JSX.Element => {
  return (
    <span>
      <For each={props.text.split(/<\/?code>/u)} keyed={false}>
        {(part, index) => {
          return index % 2 === 1 ? <code>{part()}</code> : <>{part()}</>;
        }}
      </For>
    </span>
  );
};
