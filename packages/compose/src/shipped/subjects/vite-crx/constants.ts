import { HOSTED_GROUPS, PLAIN_GROUPS } from '../constants';

import type { Parameter, Subject } from '../../utils/variantUtils';

const VITE_CONFIG_PARAMETERS: Readonly<Record<string, Parameter>> = {
  './hostedFramework': { question: 'hostedFramework', default: 'none' },
  './surfaces': { question: 'surfaces', default: 'devtools-panel-off' },
};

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
  {
    shell: 'vite-crx',
    path: 'vite.config.ts',
    where: { styling: 'css' },
    base: 'vite-crx/vite-config/vite.config.ts',
    parameters: VITE_CONFIG_PARAMETERS,
    groups: HOSTED_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-crx',
    path: 'vite.config.ts',
    where: { styling: 'tailwind' },
    base: 'vite-crx/vite-config/vite.config.tailwind.ts',
    parameters: VITE_CONFIG_PARAMETERS,
    groups: HOSTED_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-crx',
    path: 'vite.config.ts',
    where: { styling: 'stylex' },
    base: 'vite-crx/vite-config/vite.config.stylex.ts',
    parameters: VITE_CONFIG_PARAMETERS,
    groups: HOSTED_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-crx',
    path: 'vitest.config.ts',
    base: 'vite-crx/vitest-config/vitest.config.ts',
    parameters: {
      './hostedFramework': {
        question: 'hostedFramework',
        files: {
          none: 'hostedFramework.ts',
          react: 'hostedFramework.ts',
          solid: 'hostedFramework.solid.ts',
          svelte: 'hostedFramework.svelte.ts',
          vue: 'hostedFramework.vue.ts',
        },
      },
      './styling': { question: 'styling', default: 'classes' },
      './surfaces': { question: 'surfaces', default: 'popup' },
    },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'vite-crx',
    path: 'stylelint.config.js',
    base: 'vite-crx/stylelint-config/stylelint.config.js',
    parameters: {
      './hostedFramework': {
        question: 'hostedFramework',
        files: {
          none: 'hostedFramework.js',
          react: 'hostedFramework.js',
          solid: 'hostedFramework.js',
          svelte: 'hostedFramework.svelte.js',
          vue: 'hostedFramework.vue.js',
        },
      },
      './styling': { question: 'styling', default: 'css' },
    },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
];
