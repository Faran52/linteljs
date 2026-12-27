import {
  describe,
  expect,
  it,
} from 'vitest';

import { inlangSettingsWriter } from './inlangSettingsWriter';

describe('inlangSettingsWriter', () => {
  it.each([
    ['apps/web', '../..'],
    ['.', '.'],
  ])('lists the languages and reads the plugin of a project in %s from the root', (dir, root) => {
    const text = inlangSettingsWriter([
      'en',
      'ar',
      'ja',
    ], 'src/i18n', dir);

    const expected = [
      '{',
      '  "$schema": "https://inlang.com/schema/project-settings",',
      '  "baseLocale": "en",',
      '  "locales": [',
      '    "en",',
      '    "ar",',
      '    "ja"',
      '  ],',
      '  "modules": [',
      `    "${root}/node_modules/@inlang/plugin-message-format/dist/index.js"`,
      '  ],',
      '  "plugin.inlang.messageFormat": {',
      '    "pathPattern": "./src/i18n/locales/{locale}/common.json"',
      '  }',
      '}',
      '',
    ].join('\n');
    expect(text).toBe(expected);
  });
});
