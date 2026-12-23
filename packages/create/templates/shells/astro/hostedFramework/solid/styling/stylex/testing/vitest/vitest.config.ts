import solid from '@solidjs/vite-plugin';

import { getViteConfig } from 'astro/config';
import { defineConfig } from 'vitest/config';

const factoryConfig = getViteConfig({
  resolve: { conditions: ['development', 'browser'] },
  test: {
    globals: true,
    environment: 'happy-dom',
    server: { deps: { inline: [/solid-js/] } },
    teardownTimeout: 2000,
    setupFiles: ['./__mocks__/setupTests.ts'],
    execArgv: ['--no-experimental-webstorage'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx,mts,js,jsx,mjs}'],
      exclude: [
        '**/*.test.*',
        '**/*.d.ts',
        'src/typings/**',
        'src/{main,index}.{ts,tsx}',
        '**/*.stylex.{ts,tsx}',
      ],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
});

// Swaps the integration's `solid` plugin for one whose output tests can cover.
export default defineConfig(async (env) => {
  const config = await factoryConfig(env);
  const plugins = [config.plugins]
    .flat(2)
    .filter((plugin) => {
      return !(typeof plugin === 'object' && plugin !== null && 'name' in plugin && plugin.name === 'solid');
    });
  const swapped = { ...config, plugins: [...plugins, solid({ refresh: false, ssr: true })] };

  return swapped;
});
