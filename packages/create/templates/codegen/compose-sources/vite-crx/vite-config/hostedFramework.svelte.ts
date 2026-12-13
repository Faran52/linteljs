import { crx } from '@crxjs/vite-plugin';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

import manifest from './manifest.json' with { type: 'json' };

import type { PluginOption } from 'vite';

export const hostedPlugins = (): PluginOption[] => {
  return [
    svelte(),
    crx({ manifest }),
  ];
};

export const tailwindPlugins = (): PluginOption[] => {
  return [
    svelte(),
    crx({ manifest }),
    tailwindcss(),
  ];
};

export const pluginsAfter = (first: PluginOption): PluginOption[] => {
  return [
    first,
    svelte(),
    crx({ manifest }),
  ];
};
