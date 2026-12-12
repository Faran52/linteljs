import { PLAIN_GROUPS } from '../constants';

import type { Subject } from '../../utils/variantUtils';

export const VITE_CRX_SUBJECTS: readonly Subject[] = [
  {
    shell: 'vite-crx',
    path: 'src/background/onInstalled.test.ts',
    base: 'vite-crx/background/onInstalled.test.ts',
    parameters: { './browser': { question: 'browser' } },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-crx',
    path: 'src/devtools/devtools.ts',
    base: 'vite-crx/devtools/devtools.ts',
    parameters: { './browser': { question: 'browser' } },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-crx',
    path: 'src/background/onInstalled.ts',
    base: 'vite-crx/background/onInstalled.ts',
    parameters: { './browser': { question: 'browser' } },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
];
