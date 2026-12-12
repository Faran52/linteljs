import type { E2e } from '@config/types';
import type { OptionalChoiceRecord } from '../../types';

export const e2eAnswer = {
  key: 'e2e',
  flag: 'e2e',
  prompt: 'E2E testing',
  kind: 'optionalChoice',
  none: {
    label: 'None',
    hint: 'No end-to-end suite',
  },
  values: {
    playwright: {
      label: 'Playwright',
      hint: 'Browser tests against the built app',
    },
    maestro: {
      label: 'Maestro',
      hint: 'Flows on a simulator or an emulator',
    },
  },
} as const satisfies OptionalChoiceRecord<E2e>;
