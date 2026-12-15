import { type Answered } from '@choices/read/manifest/manifestReader';

interface ConditionAnswers {
  key: keyof Answered;
  values: readonly string[];
}

export const REFERENCES_DIR = 'plugins/linteljs/skills/linteljs/references';

// A rule line ending in `<!-- when <condition> -->` holds only where the answer is one of these.
export const CONDITIONS: ReadonlyMap<string, ConditionAnswers> = new Map<string, ConditionAnswers>([
  ['store', {
    key: 'store',
    values: [
      'zustand',
      'redux-toolkit',
      'tanstack-store',
      'pinia',
      'ngrx-signals',
      'nanostores',
    ],
  }],
  ['no-store', {
    key: 'store',
    values: [
      'react-state',
      'vue-reactivity',
      'nuxt-state',
      'runes',
      'signals',
    ],
  }],
  ['pinia', {
    key: 'store',
    values: ['pinia'],
  }],
  ['popup', {
    key: 'surfaces',
    values: ['popup'],
  }],
  ['background', {
    key: 'surfaces',
    values: ['background'],
  }],
  ['devtools-panel', {
    key: 'surfaces',
    values: ['devtools-panel'],
  }],
  ['tailwind', {
    key: 'styling',
    values: ['tailwind'],
  }],
  ['es-toolkit', {
    key: 'libraries',
    values: ['es-toolkit'],
  }],
  ['msw', {
    key: 'mocking',
    values: ['msw'],
  }],
  ['tanstack-query', {
    key: 'data',
    values: ['tanstack-query'],
  }],
  ['rtk-query', {
    key: 'data',
    values: ['rtk-query'],
  }],
  ['tanstack-router', {
    key: 'router',
    values: ['tanstack-router'],
  }],
  ['react-router', {
    key: 'router',
    values: ['react-router', 'react-router-framework'],
  }],
  ['react-router-framework', {
    key: 'router',
    values: ['react-router-framework'],
  }],
  ['no-react-router-framework', {
    key: 'router',
    values: [
      'single-page',
      'react-router',
      'tanstack-router',
    ],
  }],
]);
