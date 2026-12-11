import {
  expect,
  it,
} from 'vitest';

import { missingFileCheck } from './missingFileCheck';

const share = {
  setupFiles: ['setupMsw.ts', 'setupI18n.ts'],
  tsconfig: {
    compilerOptions: {
      paths: {
        '@apis/*': ['./src/lib/apis/*'],
        '@config': ['./src/config/index.ts'],
      },
    },
  },
};

it('finds every setup file and alias target the tree lacks', () => {
  const tree = {
    writes: [
      {
        path: '__mocks__/setupMsw.ts',
        content: '',
        source: 'mocking/msw',
      },
      {
        path: 'src/lib/apisClient.ts',
        content: '',
        source: 'data/fetch',
      },
    ],
    shares: [{ source: 'shells/vite-react/testing/vitest', share }],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: '__mocks__/setupI18n.ts',
      detail: 'named by shells/vite-react/testing/vitest setupFiles, absent from the tree',
    },
    {
      check: 'missing-file',
      path: 'src/lib/apis/*',
      detail: 'named by shells/vite-react/testing/vitest tsconfig paths @apis/*, absent from the tree',
    },
    {
      check: 'missing-file',
      path: 'src/config/index.ts',
      detail: 'named by shells/vite-react/testing/vitest tsconfig paths @config, absent from the tree',
    },
  ]);
});

it('passes a tree holding every file its shares name', () => {
  const tree = {
    writes: [
      {
        path: '__mocks__/setupMsw.ts',
        content: '',
        source: 'mocking/msw',
      },
      {
        path: '__mocks__/setupI18n.ts',
        content: '',
        source: 'testing/vitest',
      },
      {
        path: 'src/lib/apis/client.ts',
        content: '',
        source: 'data/fetch',
      },
      {
        path: 'src/config/index.ts',
        content: '',
        source: 'shells/vite-react/base',
      },
    ],
    shares: [
      { source: 'shells/vite-react/testing/vitest', share },
      { source: 'shells/vite-react', share: { scripts: { dev: 'vite' } } },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([]);
});
