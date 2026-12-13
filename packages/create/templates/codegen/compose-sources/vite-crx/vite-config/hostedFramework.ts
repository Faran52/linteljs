import { crx } from '@crxjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';

import manifest from './manifest.json' with { type: 'json' };

import type { PluginOption } from 'vite';

export const hostedPlugins = (): PluginOption[] => {
  return [
    crx({ manifest }),
  ];
};

export const tailwindPlugins = (): PluginOption[] => {
  return [
    crx({ manifest }),
    tailwindcss(),
  ];
};

export const pluginsAfter = (first: PluginOption): PluginOption[] => {
  return [
    first,
    crx({ manifest }),
  ];
};
