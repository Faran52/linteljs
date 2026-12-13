import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vitest/config';

import type { ViteUserConfigFn } from 'vitest/config';

export const conditions = () => {
  return { resolve: { conditions: ['development', 'browser'] } };
};

export const inline = () => {
  return { server: { deps: { inline: [/solid-js/] } } };
};

export const include = 'src/**/*.{ts,tsx,mts,js,jsx,mjs}';

export const exportedComment = 'Swaps the integration\'s `solid` plugin for one whose output tests can cover.';

export const exported = (factoryConfig: ViteUserConfigFn) => {
  return defineConfig(async (env) => {
    const config = await factoryConfig(env);
    const plugins = [config.plugins]
      .flat(2)
      .filter((plugin) => {
        return !(typeof plugin === 'object' && plugin !== null && 'name' in plugin && plugin.name === 'solid');
      });
    const swapped = { ...config, plugins: [...plugins, solid({ refresh: false, ssr: true })] };

    return swapped;
  });
};
