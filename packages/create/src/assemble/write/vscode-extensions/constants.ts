export const EXTENSIONS_PATH = '.vscode/extensions.json';

// The package a project installs to the editor extension its own maintainers publish for it.
export const EXTENSIONS: Readonly<Record<string, string>> = {
  'eslint': 'dbaeumer.vscode-eslint',
  'stylelint': 'stylelint.vscode-stylelint',
  'vue': 'Vue.volar',
  'nuxt': 'Vue.volar',
  'svelte': 'svelte.svelte-vscode',
  '@angular/core': 'Angular.ng-template',
  'astro': 'astro-build.astro-vscode',
  'expo': 'expo.vscode-expo-tools',
};
