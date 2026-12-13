import { crx } from '@crxjs/vite-plugin';
import solid from '@solidjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';

import manifest from './manifest.json' with { type: 'json' };

import type { PluginOption } from 'vite';

export const hostedPlugins = (): PluginOption[] => {
  return [
    solid({
      refresh: process.env.VITEST === undefined,
      // happy-dom reads the compiler's unquoted `<a href=/>` as an empty href.
      solid: { omitQuotes: process.env.VITEST === undefined },
    }),
    crx({ manifest }),
  ];
};

export const tailwindPlugins = (): PluginOption[] => {
  return [
    solid({
      refresh: process.env.VITEST === undefined,
      // happy-dom reads the compiler's unquoted `<a href=/>` as an empty href.
      solid: { omitQuotes: process.env.VITEST === undefined },
    }),
    crx({ manifest }),
    tailwindcss(),
  ];
};

export const pluginsAfter = (first: PluginOption): PluginOption[] => {
  return [
    first,
    solid({
      refresh: process.env.VITEST === undefined,
      // happy-dom reads the compiler's unquoted `<a href=/>` as an empty href.
      solid: { omitQuotes: process.env.VITEST === undefined },
    }),
    crx({ manifest }),
  ];
};
