import {
  describe,
  expect,
  it,
} from 'vitest';

import { chosenLanguagesOf, languagesOf } from './languageUtils';

describe('languagesOf', () => {
  it.each([
    [undefined, ['en']],
    ['ar', ['en', 'ar']],
    [[
      'ja',
      'en',
      'ko',
    ], [
      'en',
      'ja',
      'ko',
    ]],
  ])('puts English first for %o', (languages, expected) => {
    const answers = languages === undefined ? {} : { languages };
    const ordered = languagesOf(answers);

    expect(ordered).toEqual(expected);
  });

  it('throws on a language the answers should not hold', () => {
    const reading = () => {
      return languagesOf({ languages: ['xx'] });
    };

    expect(reading).toThrow('the answers name an unknown language xx');
  });
});

describe('chosenLanguagesOf', () => {
  it.each([
    [{}, []],
    [{ languages: [] }, []],
    [{ languages: ['en'] }, ['en']],
    [{ languages: ['ar'] }, ['en', 'ar']],
  ])('answers for %o', (answers, expected) => {
    const languages = chosenLanguagesOf(answers);

    expect(languages).toEqual(expected);
  });
});
