import {
  expect,
  it,
} from 'vitest';

import { pathCollisionCheck } from './pathCollisionCheck';

it('finds every path written twice, equal bytes included, naming each writer', () => {
  const tree = {
    writes: [
      {
        path: 'src/main.ts',
        content: 'a',
        source: 'shells/vite-react/base',
      },
      {
        path: 'src/main.ts',
        content: 'a',
        source: 'shells/vite-react/store/redux',
      },
      {
        path: 'README.md',
        content: 'x',
        source: 'shared',
      },
      {
        path: 'README.md',
        content: 'y',
        source: 'app/react',
      },
      {
        path: 'index.html',
        content: 'z',
        source: 'shells/vite-react/base',
      },
    ],
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };

  const findings = pathCollisionCheck(tree);

  expect(findings).toEqual([
    {
      check: 'path-collision',
      path: 'src/main.ts',
      detail: 'written by shells/vite-react/base, shells/vite-react/store/redux',
    },
    {
      check: 'path-collision',
      path: 'README.md',
      detail: 'written by shared, app/react',
    },
  ]);
});

it('passes a tree that writes each path once', () => {
  const tree = {
    writes: [
      {
        path: 'src/main.ts',
        content: 'a',
        source: 'shells/vite-react/base',
      },
      {
        path: 'src/app.ts',
        content: 'a',
        source: 'shells/vite-react/base',
      },
    ],
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };

  const findings = pathCollisionCheck(tree);

  expect(findings).toEqual([]);
});
