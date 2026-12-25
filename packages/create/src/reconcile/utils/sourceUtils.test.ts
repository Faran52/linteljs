import { expect, it } from 'vitest';

import { sourcesOf } from './sourceUtils';

it('finds the folders and the root files that hold source, and no tool, test, asset or declaration', () => {
  const sources = sourcesOf([
    'proxy.ts',
    'components/button.vue',
    '.storybook/main.ts',
    '__mocks__/setupTests.ts',
    'README.md',
    'app/page.tsx',
    'app/page.css',
    'content/post.md',
    'next-env.d.ts',
    'next.config.ts',
    'plugins/analytics.ts',
    'plugins/linteljs/hooks/register.tsx',
    'plugins/maps/index.ts',
    'public/worker.js',
    'scripts/seed.ts',
    'tests/page.test.ts',
    'typings/global.d.ts',
    'typings/module.d.mts',
    'table.d.tsx',
    'shop.config.d/page.ts',
    'workers/index.mjs',
    '__tests__/page.ts',
    'build/index.js',
    'coverage/report.js',
    'cypress/page.ts',
    'dist/index.js',
    'e2e/page.ts',
    'node_modules/zod/index.js',
    'out/index.js',
    'static/theme.css',
    'test/page.ts',
  ]);

  expect(sources).toStrictEqual({
    folders: [
      'app',
      'components',
      'plugins/maps',
      'shop.config.d',
      'workers',
    ],
    files: [
      'plugins/analytics.ts',
      'proxy.ts',
      'table.d.tsx',
    ],
  });
});
