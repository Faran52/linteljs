import { act, renderHook } from '@testing-library/react';

import { AppProviders } from '@lib/providers/AppProviders';

import { useCounter } from './counterStore';

describe('useCounter', () => {
  it('counts up, and every reader sees the same count', () => {
    const { result } = renderHook(() => {
      const readers = {
        one: useCounter(),
        two: useCounter(),
      };

      return readers;
    }, { wrapper: AppProviders });

    act(() => {
      result.current.one.add();
    });

    expect(result.current.one.count).toBe(1);
    expect(result.current.two.count).toBe(1);
  });

  it('names the provider it needs', () => {
    const reading = () => {
      return renderHook(useCounter);
    };

    expect(reading).toThrow(/Provider/u);
  });
});
