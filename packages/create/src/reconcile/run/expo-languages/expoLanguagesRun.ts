import { uniq } from 'es-toolkit';

import { type Language } from '@config/types';

import { quote } from '@assemble/utils/quoteUtils';
import {
  directionLineOf,
  localeOf,
  type LocalePlatform,
  localizationLinesOf,
  readsRightToLeft,
  supportedLinesOf,
} from '@assemble/write/utils/localizationUtils';

import { OPTIONS } from './constants';
import {
  isSharedIn,
  localesIn,
  withoutComments,
} from './utils/configTextUtils';

// Lines an app.config.ts lacks, and where they go.
export interface ExpoGap {
  readonly place: string;
  readonly lines: readonly string[];
}

const undeclaredIn = (text: string, platform: LocalePlatform, languages: readonly Language[]): string[] => {
  const declared = localesIn(text, platform);

  return languages
    .map((language) => {
      return localeOf(platform, language);
    })
    .filter((locale) => {
      return !declared.includes(locale);
    });
};

const localeGapOf = (place: string, locales: readonly string[]): ExpoGap => {
  const gap: ExpoGap = {
    place,
    lines: locales
      .map((locale) => {
        return `${quote(locale)},`;
      }),
  };

  return gap;
};

const localeGapsOf = (text: string, languages: readonly Language[]): ExpoGap[] => {
  if (!text.includes('supportedLocales')) {
    const block: ExpoGap[] = [{
      place: OPTIONS,
      lines: supportedLinesOf(languages),
    }];

    return block;
  }

  const ios = undeclaredIn(text, 'ios', languages);
  const android = undeclaredIn(text, 'android', languages);
  const shared = uniq([...ios, ...android]);
  const gaps = isSharedIn(text)
    ? [localeGapOf('in supportedLocales', shared)]
    : [localeGapOf('in supportedLocales.ios', ios), localeGapOf('in supportedLocales.android', android)];

  return gaps
    .filter(({ lines }) => {
      return lines.length > 0;
    });
};

const directionGapsOf = (text: string, languages: readonly Language[]): ExpoGap[] => {
  const isRefused = /\bsupportsRTL['"]?\s*:\s*false\b/u.test(text);
  const isNamed = text.includes('supportsRTL');
  const isLacking = readsRightToLeft(languages) && (isRefused || !isNamed);
  const gap: ExpoGap = {
    place: isRefused ? 'in place of supportsRTL: false' : OPTIONS,
    lines: [directionLineOf(languages)],
  };

  const gaps = isLacking ? [gap] : [];

  return gaps;
};

// What the project's app.config.ts lacks for the languages recorded, read as text and never evaluated.
export const expoLanguagesRun = (config: string, languages: readonly Language[]): ExpoGap[] => {
  if (languages.length === 0) {
    return [];
  }

  const text = withoutComments(config);

  if (!text.includes('expo-localization')) {
    const plugin: ExpoGap[] = [{
      place: 'in plugins, with the expo-localization package installed',
      lines: localizationLinesOf(languages),
    }];

    return plugin;
  }

  const gaps = [...directionGapsOf(text, languages), ...localeGapsOf(text, languages)];

  return gaps;
};
