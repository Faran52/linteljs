import process from 'node:process';

import { defineConfig, devices } from '@playwright/test';

const { CI } = process.env;

// Where the built app is served.
const BASE_URL = 'http://localhost:4173';

// Milliseconds, for the build and the server together.
const SERVER_TIMEOUT = 180_000;

export default defineConfig({
  testDir: 'e2e',
  // A name Vitest does not collect.
  testMatch: '**/*.e2e.ts',
  forbidOnly: CI !== undefined,
  retries: CI === undefined ? 0 : 2,
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: devices['Desktop Chrome'],
    },
  ],
  webServer: {
    command: 'node --run build && node --run preview',
    url: BASE_URL,
    timeout: SERVER_TIMEOUT,
  },
});
