import type { Mocking } from '@config/types';
import type { OptionalChoiceRecord } from '../../types';

export const mockingAnswer = {
  key: 'mocking',
  flag: 'mocking',
  prompt: 'API mocking',
  note: 'not on typescript, webextension or react-native',
  // msw 3 dropped `msw/native`, which leaves React Native no msw.
  slot: (target) => {
    return target.noContactPage !== true && target.framework !== 'react-native';
  },
  kind: 'optionalChoice',
  none: {
    label: 'None',
    hint: 'The api layer answers locally, with no request to intercept',
  },
  values: {
    msw: {
      label: 'MSW',
      hint: 'Handlers that answer real requests, in the browser and in tests',
    },
  },
} as const satisfies OptionalChoiceRecord<Mocking>;
