import { defineConfig, mergeConfig } from 'vitest/config';

import { conditions, include } from './hostedFramework';
import { teardown } from './styling';
import { configExclude } from './surfaces';
import viteConfig from './vite.config.js';

export default mergeConfig(
  viteConfig,
  defineConfig({
    ...conditions(),
    test: {
      globals: true,
      environment: 'happy-dom',
      ...teardown,
      setupFiles: ['./__mocks__/setupTests.ts'],
      execArgv: ['--no-experimental-webstorage'],
      coverage: {
        provider: 'v8',
        include: [include],
        exclude: [
          '**/*.test.*',
          '**/*.d.ts',
          'src/typings/**',
          'src/{main,index}.{ts,tsx}',
          '**/*.stylex.{ts,tsx}',
          ...configExclude,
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
