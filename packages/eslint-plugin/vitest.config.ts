import { defineConfig, type ViteUserConfig } from 'vitest/config';

const config: ViteUserConfig = {
  cacheDir: '.vitest-cache',
  // Not each file's nearest: a mod's tsconfig extends engine-written types that CI lacks.
  tsconfig: 'tsconfig.json',
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    // Stryker reuses a worker between mutants, so every run holds the suites to sharing one.
    isolate: false,
    setupFiles: ['../../vitest.setup.ts'],
    unstubGlobals: true,
    watch: false,
    pool: 'threads',
    testTimeout: 30000,
    include: ['src/**/*.test.ts'],
  },
};

export default defineConfig(config);
