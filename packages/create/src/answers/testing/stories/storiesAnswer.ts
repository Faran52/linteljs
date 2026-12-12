import type { Stories } from '@config/types';
import type { OptionalChoiceRecord } from '../../types';

export const storiesAnswer = {
  key: 'stories',
  flag: 'stories',
  prompt: 'Component stories',
  // Astro takes its hosted framework, so a plain or Solid Astro has none.
  kind: 'optionalChoice',
  none: {
    label: 'None',
    hint: 'No component workshop',
  },
  values: {
    storybook: {
      label: 'Storybook',
      hint: 'Components rendered and tested in isolation',
    },
  },
} as const satisfies OptionalChoiceRecord<Stories>;
