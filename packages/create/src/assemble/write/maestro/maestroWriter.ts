import { APP_ID_TOKEN } from '../expo-config/constants';
import { appIdOf } from '../expo-config/utils/appIdUtils';
import { anchoredReplace } from '../utils/anchorUtils';

import { FLOW_EXTENSION, FLOWS_DIR } from './constants';

// A flow drives the installed app by the identifier `app.config.ts` gives it.
export const maestroWriter = (path: string, text: string, name: string): string => {
  const isFlow = path.startsWith(FLOWS_DIR) && path.endsWith(FLOW_EXTENSION);

  if (!isFlow) {
    return text;
  }

  const appId = appIdOf(name);

  return anchoredReplace(text, path, APP_ID_TOKEN, appId);
};
