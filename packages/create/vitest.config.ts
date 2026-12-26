import { defineConfig } from 'vitest/config';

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
    // Real fs and spawned binaries per test; shared CI runners need more than the 5s default.
    testTimeout: 30000,
    include: [
      'src/**/*.test.ts',
      'templates/project/scripts/**/*.test.ts',
      'templates/project/packageManager/**/*.test.ts',
      'templates/project/plugins/**/*.test.ts',
    ],
  },
});
