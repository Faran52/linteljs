import { defineConfig } from 'vitest/config';

// Every case runs a real ESLint; under `--coverage` the 5s default times out on a loaded machine.
export default defineConfig({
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
    include: ['src/**/*.test.ts'],
    testTimeout: 60000,
  },
});
