import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Language } from '@config/types';

import { expoConfigWriter } from '@assemble/write/expo-config/expoConfigWriter';
import { localizationLinesOf, supportedLinesOf } from '@assemble/write/utils/localizationUtils';
import { TEMPLATES_ROOT } from '@disk';

import { expoLanguagesRun } from './expoLanguagesRun';

const template = await readFile(join(TEMPLATES_ROOT, 'shells/expo/base/app.config.ts'), 'utf8');

const configOf = (languages: readonly Language[]): string => {
  return expoConfigWriter(template, 'demo-app', languages);
};

const RIGHT_TO_LEFT = '        supportsRTL: true,';

describe('expoLanguagesRun', () => {
  it.each<[string, Language[]]>([
    ['no language', []],
    ['left-to-right ones', ['en', 'ja']],
    ['every spelling', [
      'en',
      'ar',
      'zh-CN',
      'zh-TW',
    ]],
  ])('finds nothing lacking in the config written for %s', (_, languages) => {
    const gaps = expoLanguagesRun(configOf(languages), languages);

    expect(gaps).toEqual([]);
  });

  it('names each list a later language belongs in, as its system spells it', () => {
    const gaps = expoLanguagesRun(configOf(['en', 'ja']), [
      'en',
      'ja',
      'zh-CN',
    ]);

    expect(gaps).toEqual([
      {
        place: 'in supportedLocales.ios',
        lines: ["'zh-Hans',"],
      },
      {
        place: 'in supportedLocales.android',
        lines: ["'zh-CN',"],
      },
    ]);
  });

  it('turns right to left on for a later language that reads that way', () => {
    const gaps = expoLanguagesRun(configOf(['en', 'ja']), [
      'en',
      'ja',
      'ar',
    ]);

    expect(gaps[0]).toEqual({
      place: 'in place of supportsRTL: false',
      lines: [RIGHT_TO_LEFT],
    });

    expect(gaps).toHaveLength(3);
  });

  it('names the whole option in a config written without languages', () => {
    const gaps = expoLanguagesRun(configOf([]), ['en', 'ja']);

    expect(gaps).toEqual([
      {
        place: 'in the options of expo-localization',
        lines: supportedLinesOf(['en', 'ja']),
      },
    ]);
  });

  it('names both spellings for one list that serves both systems', () => {
    const config = "plugins: [['expo-localization', { supportedLocales: ['en'] }]]";
    const gaps = expoLanguagesRun(config, [
      'en',
      'ko',
      'zh-CN',
    ]);

    expect(gaps).toEqual([
      {
        place: 'in supportedLocales',
        lines: [
          "'ko',",
          "'zh-Hans',",
          "'zh-CN',",
        ],
      },
    ]);
  });

  it.each([
    'supportsRTL: false,',
    '"supportsRTL":false,',
    "'supportsRTL' :  false,",
  ])('asks for right to left in place of %s', (direction) => {
    const config = `['expo-localization', { ${direction} supportedLocales: ['en', 'ar'] }]`;
    const gaps = expoLanguagesRun(config, ['en', 'ar']);

    expect(gaps).toEqual([
      {
        place: 'in place of supportsRTL: false',
        lines: [RIGHT_TO_LEFT],
      },
    ]);
  });

  it.each([
    [
      'nowhere',
      '',
      true,
    ],
    [
      'in a comment',
      '// supportsRTL: true',
      true,
    ],
    [
      'on',
      'supportsRTL: true,',
      false,
    ],
    [
      'by a name',
      'supportsRTL: isRightToLeft,',
      false,
    ],
  ])('reads a direction set %s', (_, direction, isLacking) => {
    const config = `['expo-localization', {
      ${direction}
      supportedLocales: ['en', 'ar'],
    }]`;
    const expected = isLacking
      ? [
          {
            place: 'in the options of expo-localization',
            lines: [RIGHT_TO_LEFT],
          },
        ]
      : [];
    const gaps = expoLanguagesRun(config, ['en', 'ar']);

    expect(gaps).toEqual(expected);
  });

  it('names the whole plugin where the config has none', () => {
    const gaps = expoLanguagesRun("plugins: ['expo-router'], // expo-localization", ['en', 'ar']);

    expect(gaps).toEqual([
      {
        place: 'in plugins, with the expo-localization package installed',
        lines: localizationLinesOf(['en', 'ar']),
      },
    ]);
  });
});
