import { getViteConfig } from 'astro/config';

import 'vitest/config';

const factoryConfig = getViteConfig({
  resolve: { conditions: ['browser'] },
  test: {
    globals: true,
    environment: 'happy-dom',
    teardownTimeout: 2000,
    setupFiles: ['./__mocks__/setupTests.ts'],
    execArgv: ['--no-experimental-webstorage'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx,mts,js,jsx,mjs,svelte}'],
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

export default factoryConfig;
