import type { Browser } from '@config/types';
import type { ChoiceRecord } from '../../types';

export const browserAnswer = {
  key: 'browser',
  flag: 'browser',
  prompt: 'Browser',
  kind: 'choice',
  values: {
    chrome: {
      label: 'Chrome',
      hint: 'MV3 service worker',
    },
    firefox: {
      label: 'Firefox',
      hint: 'MV3 event page, loaded from about:debugging',
    },
  },
  default: 'chrome',
} as const satisfies ChoiceRecord<Browser>;
