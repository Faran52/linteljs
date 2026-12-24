import { type Language } from '@config/types';

import { quote } from '../../utils/quoteUtils';
import { LANGUAGE_NAMES } from '../i18n-config/constants';

import { IOS_LOCALES, ROUTER_PLUGIN } from './constants';

const localeLinesOf = (platform: string, locales: readonly string[]): string[] => {
  const items = locales
    .map((locale) => {
      return `            ${quote(locale)},`;
    });
  const lines = [
    `          ${platform}: [`,
    ...items,
    '          ],',
  ];

  return lines;
};

// Android's Expo Go lays out left to right unless the plugin is given `supportsRTL`; in a build `true` is the default.
const directionLinesOf = (languages: readonly Language[]): string[] => {
  const rtl = languages
    .some((language) => {
      return LANGUAGE_NAMES[language].dir === 'rtl';
    });
  const lines = rtl ? ['        supportsRTL: true,'] : [];

  return lines;
};

// Throws: a silent miss on a drifted anchor would ship a build that declares no language.
export const expoConfigWriter = (text: string, languages: readonly Language[]): string => {
  if (!text.includes(ROUTER_PLUGIN)) {
    throw new Error(`app.config.ts no longer contains the anchor: ${ROUTER_PLUGIN.trim()}`);
  }

  const ios = languages
    .map((language) => {
      return IOS_LOCALES[language] ?? language;
    });
  const plugin = [
    '    [',
    "      'expo-localization',",
    '      {',
    ...directionLinesOf(languages),
    '        supportedLocales: {',
    ...localeLinesOf('ios', ios),
    ...localeLinesOf('android', languages),
    '        },',
    '      },',
    '    ],',
    '',
  ].join('\n');

  return text.replace(ROUTER_PLUGIN, `${ROUTER_PLUGIN}${plugin}`);
};
