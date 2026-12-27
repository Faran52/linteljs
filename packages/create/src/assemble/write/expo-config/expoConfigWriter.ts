import { type Language } from '@config/types';

import { anchoredReplace } from '../utils/anchorUtils';
import { localizationLinesOf } from '../utils/localizationUtils';

import {
  APP_ID_TOKEN,
  CONFIG_FILE,
  ROUTER_PLUGIN,
} from './constants';
import { appIdOf } from './utils/appIdUtils';

export const expoConfigWriter = (text: string, name: string, languages: readonly Language[]): string => {
  const appId = appIdOf(name);
  const identified = anchoredReplace(text, CONFIG_FILE, APP_ID_TOKEN, appId);
  const plugin = localizationLinesOf(languages).join('\n');

  return anchoredReplace(identified, CONFIG_FILE, ROUTER_PLUGIN, `${ROUTER_PLUGIN}${plugin}\n`);
};
