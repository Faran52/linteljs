import { type HostedFramework, type TargetId } from '@config/vocabulary';

import { type Answered } from '@choices/read/manifest/manifestReader';

interface ShellRules {
  // The suffix of the shell's own fragments, and in a monorepo of its copies.
  label: string;
  // A library has no pages, components or api layer, so the standard layout's rules do not apply.
  library: boolean;
  state: readonly string[];
}

interface ConditionAnswers {
  key: keyof Answered;
  values: readonly string[];
}

// Each script an agent's settings run sits here, whatever the agent.
export const HOOKS_DIR = 'plugins/linteljs/hooks';

export const STATE_RULES: Readonly<Record<HostedFramework, readonly string[]>> = {
  react: ['react-state.md', 'hooks-order.md'],
  vue: ['vue-reactivity.md'],
  svelte: ['svelte-reactivity.md'],
  solid: ['solid-reactivity.md'],
};

// A shell that hosts a framework lists no state rule: the answer names it.
export const SHELL_RULES: Readonly<Record<TargetId, ShellRules>> = {
  'vite-react': {
    label: 'react',
    library: false,
    state: STATE_RULES.react,
  },
  'next': {
    label: 'next',
    library: false,
    state: STATE_RULES.react,
  },
  'vite-vue': {
    label: 'vue',
    library: false,
    state: STATE_RULES.vue,
  },
  'nuxt': {
    label: 'nuxt',
    library: false,
    state: STATE_RULES.vue,
  },
  'sveltekit': {
    label: 'svelte',
    library: false,
    state: STATE_RULES.svelte,
  },
  'vite-solid': {
    label: 'solid',
    library: false,
    state: STATE_RULES.solid,
  },
  'astro': {
    label: 'astro',
    library: false,
    state: [],
  },
  'angular-cli': {
    label: 'angular',
    library: false,
    state: [],
  },
  'vite-crx': {
    label: 'webextension',
    library: false,
    state: [],
  },
  'expo': {
    label: 'react-native',
    library: false,
    state: STATE_RULES.react,
  },
  'typescript': {
    label: 'package',
    library: true,
    state: [],
  },
};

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

// The front matter that scopes a fragment, and each quoted glob in it.
export const PATHS = /^---\npaths:\n((?: {2}- .+\n)+)---\n/u;

export const QUOTED = /(?<=")[^"\n]+(?=")/gu;

export const HEADING = /^# (.+)$/mu;

// A run the answers dropped leaves the blank lines that stood on both sides of it.
export const BLANK_LINES = /\n{3,}/gu;
