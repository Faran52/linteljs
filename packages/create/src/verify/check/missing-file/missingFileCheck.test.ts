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

it('finds every place root, pages directory and page file the tree lacks, a surface naming no page file', () => {
  const shell = {
    place: {
      naming: 'camel',
      tests: '.test',
      ui: 'src/components/ui',
      public: 'public',
    },
    pages: {
      'home': 'src/pages/home',
      'about': 'src/pages/about',
      'surface:popup': 'src/popup',
    },
  };
  const tree = {
    writes: [
      {
        path: 'src/components/ui/button/Button.tsx',
        content: '',
        source: 'kit/react',
      },
      {
        path: 'src/pages/home/HomePage.tsx',
        content: '',
        source: 'app/react',
      },
      {
        path: 'src/pages/about/aboutPage.test.tsx',
        content: '',
        source: 'app/react',
      },
    ],
    shares: [
      { source: 'shells/vite-react', share: shell },
      { source: 'shells/vite-react/router/client-side', share: { place: { pages: '{dir}/{Page}Page' } } },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: 'public/*',
      detail: 'named by shells/vite-react place public, absent from the tree',
    },
    {
      check: 'missing-file',
      path: 'src/popup/*',
      detail: 'named by shells/vite-react pages surface:popup, absent from the tree',
    },
    {
      check: 'missing-file',
      path: 'src/pages/about/AboutPage.*',
      detail: 'named by place pages for about, absent from the tree',
    },
  ]);
});
