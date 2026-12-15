import { type Language } from '@config/types';

import { LANGUAGE_NAMES, LOOKUP_TAGS } from './constants';

const identifierOf = (language: Language): string => {
  return language
    .replace(/-(\w)(\w)/u, (_match, first: string, second: string) => {
      return `${first}${second.toLowerCase()}`;
    });
};

// Its imports are the languages chosen.
export const i18nConfigWriter = (languages: readonly Language[]): string => {
  const imports = languages
    .map((language) => {
      return `import ${identifierOf(language)} from './locales/${language}/common.json';`;
    })
    .toSorted((left, right) => {
      return left.localeCompare(right);
    });
  const options = languages
    .map((language) => {
      const { label, dir } = LANGUAGE_NAMES[language];

      return `  {\n    id: '${language}',\n    label: '${label}',\n    dir: '${dir}',\n  },`;
    });
  // `quote-props` quotes every key once one needs it, and none otherwise.
  const quote = languages
    .some((language) => {
      return language.includes('-');
    })
    ? '\''
    : '';
  const resources = languages
    .map((language) => {
      return `  ${quote}${language}${quote}: { common: ${identifierOf(language)} },`;
    });

  const source = [
    ...imports,
    '',
    'export const fallbackLanguage = \'en\';',
    '',
    '// Written by the language switcher alone: a detected language is never stored.',
    'export const languageStorageKey = \'language\';',
    '',
    'export const languages = [',
    ...options,
    '] as const;',
    '',
    'export const resources = {',
    ...resources,
    '};',
    '',
    ...LOOKUP_TAGS,
    '',
  ].join('\n');

  return source;
};
