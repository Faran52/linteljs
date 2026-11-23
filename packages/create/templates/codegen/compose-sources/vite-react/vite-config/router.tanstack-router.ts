import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter, tanstackRouterGenerator } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';

import type { PluginOption } from 'vite';

export const routerPlugins = (): PluginOption[] => {
  return [
    // The full plugin adds HMR code to each route file, which no test reaches.
    process.env.VITEST === undefined
      ? tanstackRouter({ target: 'react' })
      : tanstackRouterGenerator({ target: 'react' }),
    react({ compiler: process.env.VITEST === undefined }),
  ];
};

export const tailwindPlugins = (): PluginOption[] => {
  return [
    // The full plugin adds HMR code to each route file, which no test reaches.
    process.env.VITEST === undefined
      ? tanstackRouter({ target: 'react' })
      : tanstackRouterGenerator({ target: 'react' }),
    react({ compiler: process.env.VITEST === undefined }),
    tailwindcss(),
  ];
};

export const pluginsAfter = (first: PluginOption): PluginOption[] => {
  return [
    first,
    // The full plugin adds HMR code to each route file, which no test reaches.
    process.env.VITEST === undefined
      ? tanstackRouter({ target: 'react' })
      : tanstackRouterGenerator({ target: 'react' }),
    react({ compiler: process.env.VITEST === undefined }),
  ];
};
