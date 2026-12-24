import {
  describe,
  expect,
  it,
} from 'vitest';

import { expoConfigWriter } from './expoConfigWriter';

const TEMPLATE = `const APP_ID = 'com.anonymous.linteljs-project-name';
  plugins: [
    'expo-router',
    './src/plugin.ts',
  ],
`;

describe('expoConfigWriter', () => {
  it('declares each language under the codes its system knows', () => {
    const text = expoConfigWriter(TEMPLATE, 'demo-app', [
      'en',
      'zh-CN',
      'zh-TW',
    ]);

    expect(text).toBe(`const APP_ID = 'com.anonymous.demoapp';
  plugins: [
    'expo-router',
    [
      'expo-localization',
      {
        supportedLocales: {
          ios: [
            'en',
            'zh-Hans',
            'zh-Hant',
          ],
          android: [
            'en',
            'zh-CN',
            'zh-TW',
          ],
        },
      },
    ],
    './src/plugin.ts',
  ],
`);
  });

  it('allows right to left when a language reads that way', () => {
    const text = expoConfigWriter(TEMPLATE, 'demo-app', [
      'en',
      'ja',
      'ar',
    ]);

    expect(text).toContain(`      {
        supportsRTL: true,
        supportedLocales: {
`);
  });

  it('names the app alone without languages', () => {
    const text = expoConfigWriter(TEMPLATE, 'demo-app', []);
    const identified = TEMPLATE.replace('linteljs-project-name', 'demoapp');

    expect(text).toBe(identified);
  });

  it.each([
    [
      'its identifier',
      "    'expo-router',\n",
      'com.anonymous.linteljs-project-name',
    ],
    [
      'the router plugin',
      "'com.anonymous.linteljs-project-name'\n",
      "'expo-router',",
    ],
  ])('throws when the config has lost %s', (_, text, anchor) => {
    const write = (): string => {
      return expoConfigWriter(text, 'demo-app', ['en', 'ar']);
    };

    expect(write).toThrow(`app.config.ts no longer contains the anchor: ${anchor}`);
  });
});
