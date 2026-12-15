import {
  describe,
  expect,
  it,
} from 'vitest';

import { i18nConfigWriter } from './i18nConfigWriter';

describe('i18nConfigWriter', () => {
  it('names each language in its own script, and its direction', () => {
    const text = i18nConfigWriter([
      'ja',
      'ko',
      'zh-CN',
      'zh-TW',
    ]);
    const named = text
      .split('\n')
      .filter((line) => {
        return /^ {4}(?:label|dir):/u.test(line);
      });

    const expected = [
      '    label: \'日本語\',',
      '    dir: \'ltr\',',
      '    label: \'한국어\',',
      '    dir: \'ltr\',',
      '    label: \'简体中文\',',
      '    dir: \'ltr\',',
      '    label: \'繁體中文\',',
      '    dir: \'ltr\',',
    ];
    expect(named).toEqual(expected);
  });

  it('imports each locale under a sorted, valid name and quotes every key once one needs it', () => {
    const text = i18nConfigWriter([
      'en',
      'zh-TW',
      'ar',
    ]);
    const imports = text
      .split('\n')
      .filter((line) => {
        return line.startsWith('import');
      });

    const expected = [
      'import ar from \'./locales/ar/common.json\';',
      'import en from \'./locales/en/common.json\';',
      'import zhTw from \'./locales/zh-TW/common.json\';',
    ];
    expect(imports).toEqual(expected);
    expect(text).toContain('  \'zh-TW\': { common: zhTw },');
    expect(text).toContain('  \'ar\': { common: ar },');
  });

  it('writes the whole module, one block per part', () => {
    const text = i18nConfigWriter(['en', 'ar']);

    const expected = [
      'import ar from \'./locales/ar/common.json\';',
      'import en from \'./locales/en/common.json\';',
      '',
      'export const fallbackLanguage = \'en\';',
      '',
      '// Written by the language switcher alone: a detected language is never stored.',
      'export const languageStorageKey = \'language\';',
      '',
      'export const languages = [',
      '  {',
      '    id: \'en\',',
      '    label: \'English\',',
      '    dir: \'ltr\',',
      '  },',
      '  {',
      '    id: \'ar\',',
      '    label: \'العربية\',',
      '    dir: \'rtl\',',
      '  },',
      '] as const;',
      '',
      'export const resources = {',
      '  en: { common: en },',
      '  ar: { common: ar },',
      '};',
      '',
      '// The tag, then each shorter prefix of it: `zh-TW-x-hk` reads as `zh-TW`, then `zh`.',
      'export const lookupTags = (tag: string): string[] => {',
      '  // iOS names Chinese by script, `zh-Hans-CN`: the script stands for the region the codes carry.',
      '  // Hong Kong and Macau write Traditional, as Taiwan does.',
      '  const subtags = tag',
      '    .replace(/^zh-hans\\b/iu, \'zh-CN\')',
      '    .replace(/^zh-hant\\b/iu, \'zh-TW\')',
      '    .replace(/^zh-(?:hk|mo)\\b/iu, \'zh-TW\')',
      '    .split(\'-\');',
      '',
      '  return subtags',
      '    .map((_subtag, index) => {',
      '      const kept = subtags.slice(0, subtags.length - index);',
      '',
      '      return kept.join(\'-\');',
      '    });',
      '};',
      '',
    ].join('\n');
    expect(text).toBe(expected);
  });
});
