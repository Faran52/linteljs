import { DEFAULT_ANSWERS } from '../../registry';

import { dataAnswer } from './dataAnswer';

describe('dataAnswer', () => {
  it('is keyed data', () => {
    expect(dataAnswer.key).toBe('data');
  });

  it('offers rtk-query only beside the redux store', () => {
    const withRedux = dataAnswer.values['rtk-query'].only({
      ...DEFAULT_ANSWERS,
      store: 'redux-toolkit',
    });

    expect(withRedux).toBe(true);

    const withZustand = dataAnswer.values['rtk-query'].only({
      ...DEFAULT_ANSWERS,
      store: 'zustand',
    });

    expect(withZustand).toBe(false);
  });
});
