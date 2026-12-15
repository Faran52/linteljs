import { type HostedFramework, type TargetId } from '@config/vocabulary';

interface ShellRules {
  // The suffix of the shell's own fragments, and in a monorepo of its copies.
  label: string;
  // A library has no pages, components or api layer, so the standard layout's rules do not apply.
  library: boolean;
  state: readonly string[];
}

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
