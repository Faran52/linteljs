import { pluginsAnswer } from './pluginsAnswer';

describe('pluginsAnswer', () => {
  it('is keyed plugins', () => {
    expect(pluginsAnswer.key).toBe('plugins');
  });

  it('defaults to values it offers', () => {
    const actual = Object.keys(pluginsAnswer.values);
    expect(actual).toEqual(expect.arrayContaining([...pluginsAnswer.default]));
  });
});
