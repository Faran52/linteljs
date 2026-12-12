import { e2eAnswer } from './e2eAnswer';

describe('e2eAnswer', () => {
  it('is keyed e2e', () => {
    expect(e2eAnswer.key).toBe('e2e');
  });
});
