import { isString } from 'es-toolkit';

import {
  isInteger,
  type Share,
  shareOf,
} from '../../utils/shareUtils';

import {
  HOME_SPEC,
  NAVIGATION_ANCHOR,
  PLAYWRIGHT_CONFIG,
  PORT_ANCHOR,
  SCRIPT_ANCHOR,
} from './constants';

// Throws: a silent miss on a drifted anchor would test the wrong server, or wait for a control the header lacks.
const anchoredReplace = (text: string, path: string, anchor: string, replacement: string): string => {
  if (!text.includes(anchor)) {
    throw new Error(`${path} no longer contains the anchor: ${anchor}`);
  }

  return text.replace(anchor, replacement);
};

const configOf = (text: string, { script, port }: Share): string => {
  const scripted = isString(script)
    ? anchoredReplace(text, PLAYWRIGHT_CONFIG, SCRIPT_ANCHOR, `node --run ${script}`)
    : text;

  return isInteger(port)
    ? anchoredReplace(scripted, PLAYWRIGHT_CONFIG, PORT_ANCHOR, `localhost:${String(port)}`)
    : scripted;
};

const specOf = (text: string, { navigation }: Share): string => {
  return isString(navigation)
    ? anchoredReplace(text, HOME_SPEC, NAVIGATION_ANCHOR, `getByRole('${navigation}', { name: 'Contact' })`)
    : text;
};

// One suite for every shell; the share's `playwright` holds what a shell serves or renders otherwise.
export const playwrightWriter = (path: string, text: string, share: Share): string => {
  const facts = shareOf(share, 'playwright');

  if (path === PLAYWRIGHT_CONFIG) {
    return configOf(text, facts);
  }

  return path === HOME_SPEC ? specOf(text, facts) : text;
};
