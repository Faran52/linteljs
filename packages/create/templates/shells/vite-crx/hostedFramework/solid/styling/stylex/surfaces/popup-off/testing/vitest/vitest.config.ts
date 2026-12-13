import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config.js';

export default mergeConfig(
  viteConfig,
  defineConfig({
    resolve: { conditions: ['development', 'browser'] },
    test: {
      globals: true,
      environment: 'happy-dom',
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
          'src/config/linteljs.ts',
          'src/background/background.ts',
          'src/devtools/devtools.ts',
          'src/panel/main.ts',
        ],
        thresholds: {
          lines: 100,
          branches: 100,
          functions: 100,
          statements: 100,
        },
      },
    },
  }),
);
