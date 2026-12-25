import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  isSharedIn,
  localesIn,
  withoutComments,
} from './configTextUtils';

describe('withoutComments', () => {
  it('drops comments and keeps the slashes and quotes of a string', () => {
    const source = [
      "const url = 'https://a.dev'; // 'ar'",
      '/* \'ja\'',
      ' */const name = "it\\"s // kept";',
      'const path = `a',
      '// b`;',
    ].join('\n');
    const text = withoutComments(source);
    const kept = [
      "const url = 'https://a.dev'; ",
      'const name = "it\\"s // kept";',
      'const path = `a',
      '// b`;',
    ].join('\n');

    expect(text).toBe(kept);
  });
});

describe('isSharedIn', () => {
  it.each([
    ["supportedLocales: ['en']", true],
    ["'supportedLocales' : [\n'en']", true],
    ['"supportedLocales":["en"]', true],
    ["supportedLocales: { ios: ['en'] }", false],
    ['', false],
  ])('answers for %j with %s', (text, expected) => {
    const isShared = isSharedIn(text);

    expect(isShared).toBe(expected);
  });
});

describe('localesIn', () => {
  it.each([
    ['ios', ['en', 'zh-Hans']],
    ['android', ['en', 'zh-CN']],
  ] as const)('reads the %s list alone', (platform, expected) => {
    const text = `name: 'ar',
      supportedLocales: {
        ios: ['en', "zh-Hans"],
        'android': [
          \`en\`,
          'zh-CN',
        ],
      },`;
    const locales = localesIn(text, platform);

    expect(locales).toEqual(expected);
  });

  it.each([
    ['with no space', '{"supportedLocales":{"ios":["en"],"android":["zh-CN"]},"name":"ar"}'],
    ['with a space on each side', "{ 'supportedLocales' : { 'ios' : ['en'], 'android' : ['zh-CN'] }, 'name' : 'ar' }"],
    ['with more than one space', "{ supportedLocales:  { ios:  ['en'],  android:  ['zh-CN'] },  name:  'ar' }"],
  ])('reads each list of a config written %s', (_, text) => {
    const ios = localesIn(text, 'ios');
    const android = localesIn(text, 'android');

    expect(ios).toEqual(['en']);
    expect(android).toEqual(['zh-CN']);
  });

  it('reads one list for both systems', () => {
    const text = "name: 'ar', supportedLocales: ['en', 'ja']";
    const locales = localesIn(text, 'ios');

    expect(locales).toEqual(['en', 'ja']);
  });

  it('reads an empty list as none', () => {
    const locales = localesIn("name: 'ar', supportedLocales: { ios: [] }", 'ios');

    expect(locales).toEqual([]);
  });

  it.each([
    ['a spread', "supportedLocales: { ios: [...LOCALES, 'en'] }"],
    ['a name', 'supportedLocales: LOCALES'],
  ])('reads every string of a file whose list holds %s', (_, option) => {
    const locales = localesIn(`const LOCALES = ['ja']; ${option}`, 'ios');

    expect(locales).toContain('ja');
  });
});
