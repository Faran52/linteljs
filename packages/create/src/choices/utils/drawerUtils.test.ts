import {
  describe,
  expect,
  it,
} from 'vitest';

import { answeredValues, givenValues } from './drawerUtils';

describe('givenValues', () => {
  it('lists an answer\'s values, none kept', () => {
    const single = givenValues({ form: 'none' }, 'form');
    const unanswered = givenValues({}, 'store');

    expect([single, unanswered]).toEqual([['none'], []]);
  });
});

describe('answeredValues', () => {
  it('lists an answer\'s values but none', () => {
    const single = answeredValues({ form: 'none' }, 'form');
    const multi = answeredValues({ languages: ['en', 'ja'] }, 'languages');
    const unanswered = answeredValues({}, 'store');

    expect([
      single,
      multi,
      unanswered,
    ]).toEqual([
      [],
      ['en', 'ja'],
      [],
    ]);
  });
});
