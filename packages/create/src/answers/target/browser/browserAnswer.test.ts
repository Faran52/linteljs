import { browserAnswer } from './browserAnswer';

describe('browserAnswer', () => {
  it('is keyed browser', () => {
    expect(browserAnswer.key).toBe('browser');
  });

  it('defaults to a value it offers', () => {
    const actual = Object.keys(browserAnswer.values);
    expect(actual).toContain(browserAnswer.default);
  });
});
