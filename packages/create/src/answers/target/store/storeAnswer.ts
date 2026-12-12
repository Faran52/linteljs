import type { Store } from '@config/types';
import type { OptionalChoiceRecord } from '../../types';

export const storeAnswer = {
  key: 'store',
  flag: 'store',
  prompt: 'State store',
  kind: 'optionalChoice',
  none: {
    label: 'None',
    hint: "The framework's own state, and nothing installed",
  },
  values: {
    'zustand': {
      label: 'Zustand',
      hint: 'A hook and a store, with no provider',
    },
    'redux-toolkit': {
      label: 'Redux Toolkit',
      hint: 'Slices, and RTK Query for data fetching',
    },
    'tanstack-store': {
      label: 'TanStack Store',
      hint: 'Framework-agnostic signals, bound to yours',
    },
    'pinia': {
      label: 'Pinia',
      hint: "Vue's own store",
    },
    'ngrx-signals': {
      label: 'NgRx SignalStore',
      hint: 'Signal-based state, no reducers',
    },
    'nanostores': {
      label: 'Nano Stores',
      hint: 'Atoms shared across islands',
    },
  },
} as const satisfies OptionalChoiceRecord<Store>;
