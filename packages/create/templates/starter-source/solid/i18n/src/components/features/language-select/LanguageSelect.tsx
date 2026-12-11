import { For } from 'solid-js';

import { languages } from '@i18n/config';
import {
  chooseLanguage,
  language,
  t,
} from '@i18n/i18n';

import type { JSX } from '@solidjs/web';

export type LanguageSelectProps = Pick<JSX.SelectHTMLAttributes<HTMLSelectElement>, 'class' | 'style'>;

// Styled by the header that holds it, so every header keeps one visual language.
export const LanguageSelect = (props: LanguageSelectProps): JSX.Element => {
  return (
    <select
      class={props.class}
      style={props.style}
      aria-label={t('language')}
      value={language()}
      onChange={(event) => {
        chooseLanguage(event.currentTarget.value);
      }}
    >
      <For each={languages}>
        {(option) => {
          return (
            <option value={option.id} lang={option.id}>
              {option.label}
            </option>
          );
        }}
      </For>
    </select>
  );
};
