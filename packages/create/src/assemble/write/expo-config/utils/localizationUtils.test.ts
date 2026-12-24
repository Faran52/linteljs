import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  localeOf,
  localizationLinesOf,
  readsRightToLeft,
} from './localizationUtils';

describe('readsRightToLeft', () => {
  it.each([
    [
      'none',
      [],
      false,
    ],
    [
      'only left-to-right ones',
      ['en', 'ja'] as const,
      false,
    ],
    [
      'a right-to-left one among them',
      ['en', 'ar'] as const,
      true,
    ],
  ])('answers for %s', (_, languages, expected) => {
    const rightToLeft = readsRightToLeft(languages);

    expect(rightToLeft).toBe(expected);
  });
});

describe('localeOf', () => {
  it.each([
    [
      'ios',
      'zh-CN',
      'zh-Hans',
    ],
    [
      'android',
      'zh-CN',
      'zh-CN',
    ],
    [
      'ios',
      'ko',
      'ko',
    ],
    [
      'android',
      'ko',
      'ko',
    ],
  ] as const)('spells for %s the language %s as %s', (platform, language, expected) => {
    const locale = localeOf(platform, language);

    expect(locale).toBe(expected);
  });
});

describe('localizationLinesOf', () => {
  it('declares each language under the codes its system knows', () => {
    const lines = localizationLinesOf(['en', 'zh-TW']);

    expect(lines).toEqual([
      '    [',
      "      'expo-localization',",
      '      {',
      '        supportsRTL: false,',
      '        supportedLocales: {',
      '          ios: [',
      "            'en',",
      "            'zh-Hant',",
      '          ],',
      '          android: [',
      "            'en',",
      "            'zh-TW',",
      '          ],',
      '        },',
      '      },',
      '    ],',
    ]);
  });

  it('allows right to left when a language reads that way', () => {
    const lines = localizationLinesOf(['en', 'ar']);

    expect(lines).toContain('        supportsRTL: true,');
  });

  it('lists no locales without languages', () => {
    const lines = localizationLinesOf([]);

    expect(lines).toEqual([
      '    [',
      "      'expo-localization',",
      '      {',
      '        supportsRTL: false,',
      '      },',
      '    ],',
    ]);
  });
});
