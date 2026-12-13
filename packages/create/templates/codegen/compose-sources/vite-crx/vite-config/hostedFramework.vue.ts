import { crx } from '@crxjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';

import manifest from './manifest.json' with { type: 'json' };

import type { PluginOption } from 'vite';

export const hostedPlugins = (): PluginOption[] => {
  return [
    vue(),
    crx({ manifest }),
  ];
};

export const tailwindPlugins = (): PluginOption[] => {
  return [
    vue(),
    crx({ manifest }),
    tailwindcss(),
  ];
};

export const pluginsAfter = (first: PluginOption): PluginOption[] => {
  return [
    first,
    vue(),
    crx({ manifest }),
  ];
};
