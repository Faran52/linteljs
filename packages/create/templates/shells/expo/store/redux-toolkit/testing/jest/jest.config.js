import expo from 'jest-expo/jest-preset.js';

import tsconfig from './tsconfig.json' with { type: 'json' };

// Jest reads no tsconfig, so the aliases map from its `paths`.
const moduleNameMapper = Object.fromEntries(
  Object.entries(tsconfig.compilerOptions.paths)
    .map(([alias, [location]]) => {
      const pattern = `^${alias.replace('*', '(.*)')}$`;
      const target = location
        .replace('.', '<rootDir>')
        .replace('*', '$1');
      const entry = [pattern, target];

      return entry;
    }),
);

const [modules, ...ignored] = expo.transformIgnorePatterns;
// The preset un-ignores pnpm's store, not Bun's. jest-expo resolves the `react-native` condition, where immer and
// react-redux point at an ES module.
const transformed = '|\\.bun|immer|react-redux';

const config = {
  preset: 'jest-expo',
  moduleNameMapper,
  transformIgnorePatterns: [modules.replace(/\)\)$/u, `${transformed}))`), ...ignored],
  setupFilesAfterEnv: ['<rootDir>/__mocks__/setupTests.ts'],
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
  // A file's first render transforms React Native lazily, past Jest's 5s default on a shared CI runner.
  testTimeout: 15_000,
  collectCoverageFrom: [
    'src/**/*.{ts,tsx,mts,js,jsx,mjs}',
    '!**/*.test.*',
    '!**/*.d.ts',
    '!src/typings/**',
    '!src/{main,index}.{ts,tsx}',
    '!**/*.stylex.{ts,tsx}',
  ],
  coverageThreshold: {
    global: {
      lines: 100,
      branches: 100,
      functions: 100,
      statements: 100,
    },
  },
};

export default config;
