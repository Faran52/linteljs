import { storeAnswer } from './storeAnswer';

describe('storeAnswer', () => {
  it('is keyed store', () => {
    expect(storeAnswer.key).toBe('store');
  });
});
