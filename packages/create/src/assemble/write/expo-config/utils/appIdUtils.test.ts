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
    ['native', 'com.anonymous.xnative'],
    ['native-app', 'com.anonymous.nativeapp'],
  ])('names %s %s', (name, expected) => {
    const appId = appIdOf(name);

    expect(appId).toBe(expected);
  });
});
