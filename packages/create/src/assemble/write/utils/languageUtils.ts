import { type Language } from '@config/types';

import { LANGUAGES } from '@answers';
import { type Answered } from '@choices/read/manifest/manifestReader';

import { picksOf } from './ruleGroupUtils';

const languageOf = (value: string): Language => {
  const language = LANGUAGES
    .find((known) => {
      return known === value;
    });

  if (language === undefined) {
    throw new TypeError(`the answers name an unknown language ${value}`);
  }

  return language;
};

// English ships with any choice, first.
export const languagesOf = (answers: Answered): Language[] => {
  const { languages } = answers;
  const chosen = languages === undefined ? [] : [languages].flat();
  const others = chosen
    .filter((language) => {
      return language !== 'en';
    })
    .map(languageOf);
  const ordered: Language[] = ['en', ...others];

  return ordered;
};

// None where the starter is not translated.
export const chosenLanguagesOf = (answers: Answered): Language[] => {
  const isLocalised = picksOf(answers, 'languages').length > 0;

  return isLocalised ? languagesOf(answers) : [];
};
