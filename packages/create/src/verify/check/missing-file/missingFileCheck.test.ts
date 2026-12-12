import {
  expect,
  it,
} from 'vitest';

import { missingFileCheck } from './missingFileCheck';

const share = {
  setupFiles: [
    {
      file: 'setupMsw.ts',
      order: 900,
    },
    {
      file: 'setupI18n.ts',
      order: 300,
    },
  ],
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

it('passes a script whose node or tsx file the tree holds', () => {
  const tree = {
    writes: [
      {
        path: 'scripts/checkBannedPatterns.ts',
        content: '',
        source: 'shells/vite-react/base',
      },
    ],
    shares: [
      {
        source: 'shells/vite-react',
        share: { scripts: { 'lint:types': 'node scripts/checkBannedPatterns.ts src' } },
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([]);
});

it('finds a script file the tree lacks, skipping flags before it', () => {
  const tree = {
    writes: [],
    shares: [{ source: 'shells/vite-react', share: { scripts: { seed: 'node --env-file=.env ./scripts/seed.ts' } } }],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: 'scripts/seed.ts',
      detail: 'named by script seed, absent from the tree',
    },
  ]);
});

it('finds the missing file of a later command in a chain', () => {
  const tree = {
    writes: [
      {
        path: 'scripts/build.ts',
        content: '',
        source: 'shells/vite-react/base',
      },
    ],
    shares: [
      {
        source: 'shells/vite-react',
        share: {
          scripts: {
            release: 'vite build && tsx scripts/build.ts; node scripts/publish.ts',
            prepare: ['husky', 'node scripts/prepare.ts'],
          },
        },
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: 'scripts/publish.ts',
      detail: 'named by script release, absent from the tree',
    },
    {
      check: 'missing-file',
      path: 'scripts/prepare.ts',
      detail: 'named by script prepare, absent from the tree',
    },
  ]);
});

it('ignores a script that runs no file through node or tsx, or runs node on no file', () => {
  const tree = {
    writes: [],
    shares: [
      {
        source: 'shells/react-router',
        share: {
          scripts: {
            start: 'react-router-serve ./build/server/index.js',
            debug: 'node --inspect',
            prepare: ['husky', 'react-router typegen'],
          },
        },
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([]);
});
