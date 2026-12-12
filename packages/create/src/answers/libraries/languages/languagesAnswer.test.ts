import { LANGUAGES } from '@config/constants';

import { languagesAnswer } from './languagesAnswer';

describe('languagesAnswer', () => {
  it('is keyed languages and may be skipped', () => {
    expect(languagesAnswer.key).toBe('languages');
    expect(languagesAnswer.skippable).toBe(true);
  });

  it('offers every language a project can list, in its order', () => {
    const actual = Object.keys(languagesAnswer.values);
    expect(actual).toEqual(LANGUAGES);
  });
});
