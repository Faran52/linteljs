import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Not each file's nearest: a mod's tsconfig extends engine-written types that CI lacks.
  tsconfig: 'tsconfig.json',
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    include: ['src/**/*.test.ts'],
  },
});
