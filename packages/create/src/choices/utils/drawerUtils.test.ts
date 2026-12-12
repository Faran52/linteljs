import {
  describe,
  expect,
  it,
} from 'vitest';

import { givenValues } from './drawerUtils';

describe('givenValues', () => {
  it('lists an answer\'s values, none kept', () => {
    const single = givenValues({ form: 'none' }, 'form');
    const unanswered = givenValues({}, 'store');

    expect([single, unanswered]).toEqual([['none'], []]);
  });
});
