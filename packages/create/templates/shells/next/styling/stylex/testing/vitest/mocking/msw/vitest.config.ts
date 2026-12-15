import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vitest/config';

const stylex: (options: Partial<UserOptions>) => VitePlugin = stylexVite;
const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  plugins: [stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } })],
  resolve: { tsconfigPaths: true },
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
        'src/app/layout.tsx',
        'src/app/global-error.tsx',
        'src/instrumentation.ts',
        'src/instrumentation-client.ts',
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
