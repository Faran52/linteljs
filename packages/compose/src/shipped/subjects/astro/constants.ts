import {
  CONTACT,
  MOCKING_BASE,
  PLAIN_GROUPS,
  REACT_GROUPS,
} from '../constants';

import type { Parameter, Subject } from '../../utils/variantUtils';

const HOSTED_PARAMETERS: Readonly<Record<string, Parameter>> = {
  './hostedFramework': { question: 'hostedFramework', default: 'none' },
};

const CONFIG_PARAMETERS: Readonly<Record<string, Parameter>> = {
  ...HOSTED_PARAMETERS,
  './form': { question: 'form', default: 'astro-actions-off' },
};

export const ASTRO_SUBJECTS: readonly Subject[] = [
  {
    shell: 'astro',
    path: CONTACT,
    where: { mocking: 'local' },
    base: MOCKING_BASE,
    parameters: { './mocking': { question: 'mocking' } },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'astro',
    path: CONTACT,
    where: { form: 'libraries', mocking: 'msw' },
    base: MOCKING_BASE,
    parameters: { './mocking': { question: 'mocking' } },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'astro',
    path: CONTACT,
    where: { form: 'astro-actions', mocking: 'msw' },
    base: MOCKING_BASE,
    parameters: { './mocking': { question: 'mocking' } },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
    // The endpoint reads `astro:env/server`, which only a server environment resolves.
    header: '// @vitest-environment node',
  },
  {
    shell: 'astro',
    path: 'src/views/contact/ContactPage.test.tsx',
    base: 'astro/contact-page/ContactPage.test.tsx',
    parameters: { './hostedFramework': { question: 'hostedFramework' } },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'astro',
    path: 'src/views/contact/ContactIsland.test.tsx',
    base: 'astro/contact-island/ContactIsland.test.tsx',
    parameters: { './hostedFramework': { question: 'hostedFramework' } },
    groups: REACT_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'astro',
    path: 'astro.config.mjs',
    where: { styling: 'css' },
    base: 'astro/astro-config/astro.config.mjs',
    parameters: CONFIG_PARAMETERS,
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'astro',
    path: 'astro.config.mjs',
    where: { styling: 'tailwind' },
    base: 'astro/astro-config/astro.config.tailwind.mjs',
    parameters: CONFIG_PARAMETERS,
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'astro',
    path: 'astro.config.mjs',
    where: { styling: 'stylex' },
    base: 'astro/astro-config/astro.config.stylex.mjs',
    parameters: CONFIG_PARAMETERS,
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'astro',
    path: 'vitest.config.ts',
    base: 'astro/vitest-config/vitest.config.ts',
    parameters: {
      ...HOSTED_PARAMETERS,
      './styling': { question: 'styling', default: 'classes' },
    },
    groups: PLAIN_GROUPS,
    plainData: [],
    pureCalls: [],
    modules: {},
  },
  {
    shell: 'astro',
    path: 'stylelint.config.js',
    base: 'astro/stylelint-config/stylelint.config.js',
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
