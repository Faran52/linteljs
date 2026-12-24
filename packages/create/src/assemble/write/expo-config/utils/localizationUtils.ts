import { type Language } from '@config/types';

import { quote } from '../../../utils/quoteUtils';
import { LANGUAGE_NAMES } from '../../i18n-config/constants';
import { IOS_LOCALES } from '../constants';

export type LocalePlatform = 'ios' | 'android';

export const readsRightToLeft = (languages: readonly Language[]): boolean => {
  return languages
    .some((language) => {
      return LANGUAGE_NAMES[language].dir === 'rtl';
    });
};

export const localeOf = (platform: LocalePlatform, language: Language): string => {
  return platform === 'ios' ? IOS_LOCALES[language] ?? language : language;
};

const platformLinesOf = (platform: LocalePlatform, languages: readonly Language[]): string[] => {
  const items = languages
    .map((language) => {
      const locale = localeOf(platform, language);

      return `            ${quote(locale)},`;
    });
  const lines = [
    `          ${platform}: [`,
    ...items,
    '          ],',
  ];

  return lines;
};

const supportedLinesOf = (languages: readonly Language[]): string[] => {
  if (languages.length === 0) {
    return [];
  }

  const lines = [
    '        supportedLocales: {',
    ...platformLinesOf('ios', languages),
    ...platformLinesOf('android', languages),
    '        },',
  ];

  return lines;
};

// Always named: the plugin's own default lays an app out right to left on an Arabic Android phone, in any language.
export const localizationLinesOf = (languages: readonly Language[]): string[] => {
  const rightToLeft = String(readsRightToLeft(languages));
  const lines = [
    '    [',
    "      'expo-localization',",
    '      {',
    `        supportsRTL: ${rightToLeft},`,
    ...supportedLinesOf(languages),
    '      },',
    '    ],',
  ];

  return lines;
};
