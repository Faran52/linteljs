import { posix } from 'node:path';

import { type Language } from '@config/types';

import { INLANG_PLUGIN } from './constants';

// Inlang reads its plugin by path, not Node resolution, and a monorepo installs it at the root.
export const inlangSettingsWriter = (languages: readonly Language[], i18n: string, dir: string): string => {
  const root = dir === '.' ? '.' : posix.relative(dir, '.');
  const settings = {
    '$schema': 'https://inlang.com/schema/project-settings',
    'baseLocale': 'en',
    'locales': languages,
    'modules': [`${root}/node_modules/${INLANG_PLUGIN}/dist/index.js`],
    'plugin.inlang.messageFormat': { pathPattern: `./${i18n}/locales/{locale}/common.json` },
  };

  return `${JSON.stringify(settings, null, 2)}\n`;
};
