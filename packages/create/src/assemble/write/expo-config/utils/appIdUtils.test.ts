import {
  describe,
  expect,
  it,
} from 'vitest';

import { appIdOf } from './appIdUtils';

describe('appIdOf', () => {
  it.each([
    ['shop', 'com.anonymous.shop'],
    ['demo-app', 'com.anonymous.demoapp'],
    ['my_app.v2', 'com.anonymous.myappv2'],
    ['MyApp', 'com.anonymous.MyApp'],
    ['2048', 'com.anonymous.x2048'],
    ['2048-game', 'com.anonymous.x2048game'],
    ['native', 'com.anonymous.xnative'],
    ['native-app', 'com.anonymous.nativeapp'],
  ])('names %s %s', (name, expected) => {
    const appId = appIdOf(name);

    expect(appId).toBe(expected);
  });

  // The Java Language Specification, 3.9 Keywords and 3.10 Literals.
  const reserved = `
    abstract assert boolean break byte case catch char class const continue default do double
    else enum extends final finally float for goto if implements import instanceof int
    interface long native new package private protected public return short static strictfp
    super switch synchronized this throw throws transient try void volatile while true false
    null
  `;
  const words = reserved
    .trim()
    .split(/\s+/u);

  it.each(words)('puts a letter before %s, which Java keeps for itself', (word) => {
    const appId = appIdOf(word);

    expect(appId).toBe(`com.anonymous.x${word}`);
  });
});
