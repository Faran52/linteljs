import { type Language } from '@config/types';

import { quote } from '../../utils/quoteUtils';
import { LANGUAGE_NAMES } from '../i18n-config/constants';

import {
  APP_ID_TOKEN,
  IOS_LOCALES,
  ROUTER_PLUGIN,
} from './constants';
import { appIdOf } from './utils/appIdUtils';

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

// Throws: a silent miss on a drifted anchor would ship a build without its identifier or its languages.
const anchoredReplace = (text: string, anchor: string, replacement: string): string => {
  if (!text.includes(anchor)) {
    throw new Error(`app.config.ts no longer contains the anchor: ${anchor.trim()}`);
  }

  return text.replace(anchor, replacement);
};

export const expoConfigWriter = (text: string, name: string, languages: readonly Language[]): string => {
  const appId = appIdOf(name);
  const identified = anchoredReplace(text, APP_ID_TOKEN, appId);

  if (languages.length === 0) {
    return identified;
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

  return anchoredReplace(identified, ROUTER_PLUGIN, `${ROUTER_PLUGIN}${plugin}`);
};
