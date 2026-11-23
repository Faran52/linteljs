import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';

import type { PluginOption } from 'vite';

export const routerPlugins = (): PluginOption[] => {
  return [
    react({ compiler: process.env.VITEST === undefined }),
  ];
};

export const tailwindPlugins = (): PluginOption[] => {
  return [
    react({ compiler: process.env.VITEST === undefined }),
    tailwindcss(),
  ];
};

export const pluginsAfter = (first: PluginOption): PluginOption[] => {
  return [
    first,
    react({ compiler: process.env.VITEST === undefined }),
  ];
};
