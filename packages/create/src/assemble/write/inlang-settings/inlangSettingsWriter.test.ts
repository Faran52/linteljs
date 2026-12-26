import {
  describe,
  expect,
  it,
} from 'vitest';

import { inlangSettingsWriter } from './inlangSettingsWriter';

describe('inlangSettingsWriter', () => {
  it('lists the languages and reads the plugin from the root', () => {
    const text = inlangSettingsWriter([
      'en',
      'ar',
      'ja',
    ], 'src/i18n', 'apps/web');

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
      '    "../../node_modules/@inlang/plugin-message-format/dist/index.js"',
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
