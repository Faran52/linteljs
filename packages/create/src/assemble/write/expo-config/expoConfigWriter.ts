import { type Language } from '@config/types';

import { localizationLinesOf } from '../utils/localizationUtils';

import { APP_ID_TOKEN, ROUTER_PLUGIN } from './constants';
import { appIdOf } from './utils/appIdUtils';

// Throws: a silent miss on a drifted anchor would ship a build without its identifier or its languages.
const anchoredReplace = (text: string, anchor: string, replacement: string): string => {
  if (!text.includes(anchor)) {
    throw new Error(`app.config.ts no longer contains the anchor: ${anchor.trim()}`);
  }

  return text.replace(anchor, replacement);
};

export const expoConfigWriter = (text: string, name: string, languages: readonly Language[]): string => {
  const appId = appIdOf(name);
  const identified = anchoredReplace(text, APP_ID_TOKEN, appId);
  const plugin = localizationLinesOf(languages).join('\n');

  return anchoredReplace(identified, ROUTER_PLUGIN, `${ROUTER_PLUGIN}${plugin}\n`);
};
