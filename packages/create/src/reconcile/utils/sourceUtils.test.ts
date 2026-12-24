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
  ]);

  expect(sources).toStrictEqual({
    folders: [
      'app',
      'components',
      'plugins/maps',
    ],
    files: ['plugins/analytics.ts', 'proxy.ts'],
  });
});
