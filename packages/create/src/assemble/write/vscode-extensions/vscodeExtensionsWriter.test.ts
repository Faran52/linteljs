import { expect, it } from 'vitest';

import { type Share } from '../../utils/shareUtils';

import { vscodeExtensionsWriter } from './vscodeExtensionsWriter';

const VUE: Share = {
  dependencies: ['vue'],
  devDependencies: ['eslint', 'stylelint'],
};

it.each<[string, Share[], string[]]>([
  [
    'ESLint alone where neither Stylelint nor a framework with one is installed',
    [{ dependencies: ['react'], devDependencies: ['eslint'] }],
    ['dbaeumer.vscode-eslint'],
  ],
  [
    'Stylelint and the framework',
    [VUE],
    [
      'dbaeumer.vscode-eslint',
      'stylelint.vscode-stylelint',
      'Vue.volar',
    ],
  ],
  [
    'the template service of Angular',
    [{ dependencies: ['@angular/core'] }],
    ['Angular.ng-template'],
  ],
  [
    'a host and the framework of its islands',
    [{ dependencies: ['astro', 'svelte'] }],
    ['svelte.svelte-vscode', 'astro-build.astro-vscode'],
  ],
  [
    'what each project needs, once',
    [
      VUE,
      { dependencies: ['nuxt', 'vue'], devDependencies: ['eslint'] },
      { dependencies: ['expo'] },
    ],
    [
      'dbaeumer.vscode-eslint',
      'stylelint.vscode-stylelint',
      'Vue.volar',
      'expo.vscode-expo-tools',
    ],
  ],
])('recommends %s', (_, shares, recommendations) => {
  const text = vscodeExtensionsWriter(shares);

  expect(text).toBe(`${JSON.stringify({ recommendations }, null, 2)}\n`);
});
