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
        supportsRTL: false,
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

  it('turns right to left off without languages', () => {
    const text = expoConfigWriter(TEMPLATE, 'demo-app', []);

    expect(text).toBe(`const APP_ID = 'com.anonymous.demoapp';
  plugins: [
    'expo-router',
    [
      'expo-localization',
      {
        supportsRTL: false,
      },
    ],
    './src/plugin.ts',
  ],
`);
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
