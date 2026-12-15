import {
  describe,
  expect,
  it,
} from 'vitest';

import { inlangSettingsWriter } from './inlangSettingsWriter';

describe('inlangSettingsWriter', () => {
  it('lists the languages and reads the plugin from the project', () => {
    const text = inlangSettingsWriter([
      'en',
      'ar',
      'ja',
    ], 'src/i18n', '.');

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
      '    "./node_modules/@inlang/plugin-message-format/dist/index.js"',
      '  ],',
      '  "plugin.inlang.messageFormat": {',
      '    "pathPattern": "./src/i18n/locales/{locale}/common.json"',
      '  }',
      '}',
      '',
    ].join('\n');
    expect(text).toBe(expected);
  });

  it('reads the plugin from the root of a monorepo', () => {
    const text = inlangSettingsWriter(['en'], 'src/i18n', 'apps/web');

    expect(text).toContain('"../../node_modules/@inlang/plugin-message-format/dist/index.js"');
  });
});
