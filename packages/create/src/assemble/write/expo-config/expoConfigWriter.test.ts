import {
  describe,
  expect,
  it,
} from 'vitest';

import { expoConfigWriter } from './expoConfigWriter';

const TEMPLATE = `  plugins: [
    'expo-router',
    './src/plugin.ts',
  ],
`;

describe('expoConfigWriter', () => {
  it('declares each language under the codes its system knows', () => {
    const text = expoConfigWriter(TEMPLATE, [
      'en',
      'zh-CN',
      'zh-TW',
    ]);

    expect(text).toBe(`  plugins: [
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
    const text = expoConfigWriter(TEMPLATE, [
      'en',
      'ja',
      'ar',
    ]);

    expect(text).toContain(`      {
        supportsRTL: true,
        supportedLocales: {
`);
  });

  it('throws when the config has lost its anchor', () => {
    const write = (): string => {
      return expoConfigWriter('  plugins: [],\n', ['en', 'ar']);
    };

    expect(write).toThrow("app.config.ts no longer contains the anchor: 'expo-router',");
  });
});
