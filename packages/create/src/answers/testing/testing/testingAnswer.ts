import type { Testing } from '@config/types';
import type { ChoiceRecord } from '../../types';

export const testingAnswer = {
  key: 'testing',
  flag: 'testing',
  prompt: 'Testing',
  kind: 'choice',
  values: {
    vitest: {
      label: 'Vitest',
      hint: 'Test runner with built-in coverage',
    },
    jest: {
      label: 'Jest',
      hint: 'Through jest-expo, the runner Expo tests against',
    },
    none: {
      label: 'None',
      hint: 'No test suite',
    },
  },
  default: 'vitest',
} as const satisfies ChoiceRecord<Testing>;
