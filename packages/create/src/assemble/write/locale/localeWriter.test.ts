import {
  describe,
  expect,
  it,
} from 'vitest';

import { localeWriter } from './localeWriter';

const LOCALE = `{
  "sentMsw": "Sent.",
  "send": "Send",
  "sent": "Nothing was sent.",
  "package": "\\u2066@linteljs/create\\u2069",
  "failedMsw": "The mock refused it.",
  "failed": "Not sent."
}
`;

describe('localeWriter', () => {
  it('puts each twin\'s words under its plain key with msw, in the file\'s order', () => {
    const text = localeWriter(LOCALE, 'msw');

    expect(text).toBe(`{
  "send": "Send",
  "sent": "Sent.",
  "package": "\\u2066@linteljs/create\\u2069",
  "failed": "The mock refused it."
}
`);
  });

  it.each(['local', undefined])('keeps the plain words and drops the twins when mocking is %s', (mocking) => {
    const text = localeWriter(LOCALE, mocking);

    expect(text).toBe(`{
  "send": "Send",
  "sent": "Nothing was sent.",
  "package": "\\u2066@linteljs/create\\u2069",
  "failed": "Not sent."
}
`);
  });

  it('refuses a file that holds no object', () => {
    expect(() => {
      return localeWriter('[]', 'msw');
    })
      .toThrow('a locale file is not an object');
  });
});
