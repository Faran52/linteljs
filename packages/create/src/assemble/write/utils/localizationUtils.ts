import { type Language } from '@config/types';

import { quote } from '../../utils/quoteUtils';
import { IOS_LOCALES } from '../expo-config/constants';
import { LANGUAGE_NAMES } from '../i18n-config/constants';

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

export const supportedLinesOf = (languages: readonly Language[]): string[] => {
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

export const directionLineOf = (languages: readonly Language[]): string => {
  const rightToLeft = String(readsRightToLeft(languages));

  return `        supportsRTL: ${rightToLeft},`;
};

// Always with a direction: the plugin's default lays out any app right to left on an Android phone set to Arabic.
export const localizationLinesOf = (languages: readonly Language[]): string[] => {
  const lines = [
    '    [',
    "      'expo-localization',",
    '      {',
    directionLineOf(languages),
    ...supportedLinesOf(languages),
    '      },',
    '    ],',
  ];

  return lines;
};
