import { crx } from '@crxjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';

import manifest from './manifest.json' with { type: 'json' };

import type { PluginOption } from 'vite';

export const hostedPlugins = (): PluginOption[] => {
  return [
    react({ compiler: process.env.VITEST === undefined }),
    crx({ manifest }),
  ];
};

export const tailwindPlugins = (): PluginOption[] => {
  return [
    react({ compiler: process.env.VITEST === undefined }),
    crx({ manifest }),
    tailwindcss(),
  ];
};

export const pluginsAfter = (first: PluginOption): PluginOption[] => {
  return [
    first,
    react({ compiler: process.env.VITEST === undefined }),
    crx({ manifest }),
  ];
};
