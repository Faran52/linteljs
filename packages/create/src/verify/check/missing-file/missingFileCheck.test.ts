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
};

const tsconfig = JSON.stringify({
  compilerOptions: {
    paths: {
      '@apis/*': ['./src/lib/apis/*'],
      '@config': ['./src/config/index.ts'],
      '@ui': ['./src/components/ui'],
    },
  },
});

const write = (path: string, content = '') => {
  const written = {
    path,
    content,
    source: 'shells/vite-react/base',
  };

  return written;
};

it('finds every setup file and alias target the tree lacks', () => {
  const tree = {
    writes: [
      write('__mocks__/setupMsw.ts'),
      write('src/lib/apisClient.ts'),
      write('tsconfig.json', tsconfig),
    ],
    projects: [
      {
        dir: '.',
        shares: [{ source: 'shells/vite-react/testing/vitest', share }],
      },
    ],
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
      detail: 'named by tsconfig.json paths @apis/*, absent from the tree',
    },
    {
      check: 'missing-file',
      path: 'src/config/index.ts',
      detail: 'named by tsconfig.json paths @config, absent from the tree',
    },
    {
      check: 'missing-file',
      path: 'src/components/ui',
      detail: 'named by tsconfig.json paths @ui, absent from the tree',
    },
  ]);
});

it('passes a tree holding every file its shares name', () => {
  const tree = {
    writes: [
      write('__mocks__/setupMsw.ts'),
      write('__mocks__/setupI18n.ts'),
      write('src/lib/apis/client.ts'),
      write('src/config/index.ts'),
      write('src/components/ui/index.ts'),
      write('tsconfig.json', tsconfig),
    ],
    projects: [
      {
        dir: '.',
        shares: [
          { source: 'shells/vite-react/testing/vitest', share },
          { source: 'shells/vite-react', share: { scripts: { dev: 'vite' } } },
        ],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([]);
});

it('reads each alias target from its tsconfig.json directory and skips a tsconfig.json that does not parse', () => {
  const tree = {
    writes: [
      write('apps/web/tsconfig.json', tsconfig),
      write('apps/web/src/lib/apis/client.ts'),
      write('apps/web/src/config/index.ts'),
      write('src/components/ui/index.ts'),
      write('tsconfig.json', '{ // comment\n}'),
    ],
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: 'apps/web/src/components/ui',
      detail: 'named by apps/web/tsconfig.json paths @ui, absent from the tree',
    },
  ]);
});

it('finds a tailwind entryPoint missing beside the eslint.config.ts that passes it', () => {
  const eslintConfig = [
    'export default linteljs({',
    '  styling: \'tailwind\',',
    '  tailwind: { entryPoint: \'./src/app/globals.css\' },',
    '});',
  ].join('\n');
  const tree = {
    writes: [
      write('apps/web/eslint.config.ts', eslintConfig),
      write('eslint.config.ts', eslintConfig),
      write('apps/web/src/app/globals.css'),
    ],
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: 'src/app/globals.css',
      detail: 'named by eslint.config.ts tailwind entryPoint, absent from the tree',
    },
  ]);
});

it('finds every pages directory and page file the tree lacks, not a surface page file or a place root', () => {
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
    projects: [
      {
        dir: '.',
        shares: [
          { source: 'shells/vite-react', share: shell },
          { source: 'shells/vite-react/router/client-side', share: { place: { pages: '{dir}/{Page}Page' } } },
        ],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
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

it('reads setup files and pages from the project dir', () => {
  const tree = {
    writes: [
      write('apps/web/__mocks__/setupMsw.ts'),
      write('__mocks__/setupI18n.ts'),
      write('apps/web/src/pages/home/HomePage.tsx'),
      write('src/pages/about/AboutPage.tsx'),
    ],
    projects: [
      {
        dir: 'apps/web',
        shares: [
          { source: 'shells/vite-react/testing/vitest', share },
          {
            source: 'shells/vite-react',
            share: {
              place: {
                pages: '{dir}/{Page}Page',
              },
              pages: {
                home: 'src/pages/home',
                about: 'src/pages/about',
              },
            },
          },
        ],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: 'apps/web/__mocks__/setupI18n.ts',
      detail: 'named by shells/vite-react/testing/vitest setupFiles, absent from the tree',
    },
    {
      check: 'missing-file',
      path: 'apps/web/src/pages/about/*',
      detail: 'named by shells/vite-react pages about, absent from the tree',
    },
    {
      check: 'missing-file',
      path: 'apps/web/src/pages/about/AboutPage.*',
      detail: 'named by place pages for about, absent from the tree',
    },
  ]);
});

it('resolves the home page of a file route to its directory index', () => {
  const tree = {
    writes: [
      write('src/app/(tabs)/index.tsx'),
    ],
    projects: [
      {
        dir: '',
        shares: [
          {
            source: 'shells/expo',
            share: {
              place: { pages: '{dir}/{page}' },
              pages: {
                home: 'src/app/(tabs)',
                about: 'src/app/(tabs)',
              },
            },
          },
        ],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: 'src/app/(tabs)/about.*',
      detail: 'named by place pages for about, absent from the tree',
    },
  ]);
});

it('keeps the home page of its own directory named for it', () => {
  const tree = {
    writes: [write('src/app/home/index.ts')],
    projects: [
      {
        dir: '',
        shares: [
          {
            source: 'shells/angular-cli',
            share: {
              place: { pages: '{dir}/{page}' },
              pages: { home: 'src/app/home' },
            },
          },
        ],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: 'src/app/home/home.*',
      detail: 'named by place pages for home, absent from the tree',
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
    projects: [
      {
        dir: '.',
        shares: [
          {
            source: 'shells/vite-react',
            share: { scripts: { 'lint:types': 'node scripts/checkBannedPatterns.ts src' } },
          },
        ],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([]);
});

it.each(['node', 'tsx'])('finds a script file of %s the tree lacks, skipping flags before it', (runner) => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [
          {
            source: 'shells/vite-react',
            share: { scripts: { seed: `${runner} --env-file=.env ./scripts/seed.ts` } },
          },
        ],
      },
    ],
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
    projects: [
      {
        dir: '.',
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
    projects: [
      {
        dir: '.',
        shares: [
          {
            source: 'shells/react-router',
            share: {
              scripts: {
                start: 'react-router-serve ./build/server/index.js',
                debug: 'node --inspect',
                inspect: 'node --inspect && vite',
                prepare: ['husky', 'react-router typegen'],
                typecheck: 'node  --run typegen && tsc --noEmit',
              },
            },
          },
        ],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([]);
});

it('counts a file a share declares as generated as present', () => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [
          {
            source: 'shells/vite-react',
            share: {
              scripts: { build: 'node scripts/generated.js && node scripts/absent.js' },
              generated: ['scripts/generated.js'],
            },
          },
        ],
      },
    ],
  };

  const findings = missingFileCheck(tree);
  const paths = findings
    .map((finding) => {
      return finding.path;
    });

  expect(paths).toEqual(['scripts/absent.js']);
});

it('looks for what each project names under that project\'s dir', () => {
  const shares = [
    {
      source: 'shells/demo',
      share: {
        scripts: { seed: 'node ./scripts/seed.ts' },
        pages: { home: 'src/pages' },
      },
    },
  ];
  const tree = {
    writes: [
      {
        path: 'apps/web/scripts/seed.ts',
        content: '',
        source: 'shells/demo',
      },
      {
        path: 'apps/site/src/pages/home.ts',
        content: '',
        source: 'shells/demo',
      },
    ],
    projects: [
      {
        dir: 'apps/web',
        shares,
      },
      {
        dir: 'apps/site',
        shares,
      },
    ],
  };

  const findings = missingFileCheck(tree);
  const paths = findings
    .map((finding) => {
      return finding.path;
    });

  expect(paths).toEqual(['apps/web/src/pages/*', 'apps/site/scripts/seed.ts']);
});

it('finds a file the tree holds only under a longer name', () => {
  const tree = {
    writes: [write('scripts/seed.tsx')],
    projects: [
      {
        dir: '.',
        shares: [{ source: 'shells/vite-react', share: { scripts: { seed: 'node scripts/seed.ts' } } }],
      },
    ],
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

it('names the home page for itself beside pages in directories of their own', () => {
  const tree = {
    writes: [
      write('src/app/home/home.ts'),
      write('src/app/about/about.ts'),
    ],
    projects: [
      {
        dir: '.',
        shares: [
          {
            source: 'shells/angular-cli',
            share: {
              place: { pages: '{dir}/{page}' },
              pages: {
                home: 'src/app/home',
                about: 'src/app/about',
              },
            },
          },
        ],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([]);
});

it('reads aliases from a tsconfig.json alone, and an entryPoint from an eslint.config.ts alone', () => {
  const entryPoint = 'export default { entryPoint:\n  \'./absent.css\' };';
  const tree = {
    writes: [
      write('eslint.config.ts', entryPoint),
      write('src/config.ts', entryPoint),
      write('fixtures/aliases.json', tsconfig),
    ],
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };

  const findings = missingFileCheck(tree);

  expect(findings).toEqual([
    {
      check: 'missing-file',
      path: 'absent.css',
      detail: 'named by eslint.config.ts tailwind entryPoint, absent from the tree',
    },
  ]);
});
