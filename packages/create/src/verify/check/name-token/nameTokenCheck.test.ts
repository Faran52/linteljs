import {
  expect,
  it,
} from 'vitest';

import { nameTokenCheck } from './nameTokenCheck';

it('finds every placed file still holding the project name token', () => {
  const tree = {
    writes: [
      {
        path: 'index.html',
        content: '<title>linteljs-project-name</title>',
        source: 'shells/vite-react/router/client-side',
      },
      {
        path: 'package.json',
        content: '{"name":"linteljs-project-name"}',
        source: 'shells/vite-react/base',
      },
      {
        path: 'src/main.ts',
        content: 'export {};',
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

  const findings = nameTokenCheck(tree);

  expect(findings).toEqual([
    {
      check: 'name-token',
      path: 'index.html',
      detail: 'still holds linteljs-project-name, from shells/vite-react/router/client-side',
    },
    {
      check: 'name-token',
      path: 'package.json',
      detail: 'still holds linteljs-project-name, from shells/vite-react/base',
    },
  ]);
});

it('passes a tree whose name is filled in', () => {
  const tree = {
    writes: [{
      path: 'index.html',
      content: '<title>my-app</title>',
      source: 'shells/vite-react/base',
    }],
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };

  const findings = nameTokenCheck(tree);

  expect(findings).toEqual([]);
});
