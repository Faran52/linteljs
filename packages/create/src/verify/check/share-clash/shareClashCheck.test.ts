import {
  expect,
  it,
} from 'vitest';

import { shareClashCheck } from './shareClashCheck';

it('finds every scalar and script set twice at different values, naming the later folder', () => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [
          { source: 'shells/vite-react', share: { scripts: { dev: 'vite' }, place: { naming: 'camel' } } },
          { source: 'shells/vite-react/store/redux', share: { scripts: { dev: 'vite --host' } } },
          {
            source: 'shells/vite-react/styling/css',
            share: { place: { naming: 'kebab' }, scripts: { dev: 'vite --open' } },
          },
        ],
      },
    ],
  };

  const findings = shareClashCheck(tree);

  expect(findings).toEqual([
    {
      check: 'share-clash',
      path: 'shells/vite-react/store/redux',
      detail: 'scripts.dev is "vite" in one drawer and "vite --host" in another',
    },
    {
      check: 'share-clash',
      path: 'shells/vite-react/styling/css',
      detail: 'place.naming is "camel" in one drawer and "kebab" in another',
    },
    {
      check: 'share-clash',
      path: 'shells/vite-react/styling/css',
      detail: 'scripts.dev is "vite" in one drawer and "vite --open" in another',
    },
  ]);
});

it('finds every scalar and script set again at an equal value, inside objects too', () => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [
          {
            source: 'shells/vite-react',
            share: { scripts: { dev: 'vite' }, tsconfig: { compilerOptions: { jsx: 'react-jsx' } } },
          },
          {
            source: 'shells/vite-react/testing/vitest',
            share: { scripts: { dev: 'vite' }, tsconfig: { compilerOptions: { jsx: 'react-jsx' } } },
          },
        ],
      },
    ],
  };

  const findings = shareClashCheck(tree);

  expect(findings).toEqual([
    {
      check: 'share-clash',
      path: 'shells/vite-react/testing/vitest',
      detail: 'scripts.dev is set to "vite" again',
    },
    {
      check: 'share-clash',
      path: 'shells/vite-react/testing/vitest',
      detail: 'tsconfig.compilerOptions.jsx is set to "react-jsx" again',
    },
  ]);
});

it('unions lists, script lists included, and passes keys set once', () => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [
          { source: 'shells/vite-react', share: { scripts: { dev: 'vite', check: ['lint'] }, gitignore: ['dist'] } },
          {
            source: 'shells/vite-react/testing/vitest',
            share: { scripts: { test: 'vitest', check: ['lint', 'test'] }, gitignore: ['dist', 'coverage'] },
          },
        ],
      },
    ],
  };

  const findings = shareClashCheck(tree);

  expect(findings).toEqual([]);
});

it('passes a value set again at an equal value when a sibling folder set it first', () => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [
          { source: 'shells/vite-crx', share: { scripts: { dev: 'vite' } } },
          { source: 'shells/vite-crx/surfaces/devtools-panel', share: { eslint: { html: true } } },
          { source: 'shells/vite-crx/surfaces/popup', share: { eslint: { html: true } } },
        ],
      },
    ],
  };

  const findings = shareClashCheck(tree);

  expect(findings).toEqual([]);
});

it('finds a value set again at an equal value below the ancestor that set it first, past a sibling', () => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [
          { source: 'shells/vite-crx', share: { eslint: { html: true } } },
          { source: 'shells/vite-crx/surfaces/devtools-panel', share: { eslint: { html: true } } },
          { source: 'shells/vite-crx/surfaces/popup', share: { eslint: { html: true } } },
        ],
      },
    ],
  };

  const findings = shareClashCheck(tree);
  const paths = findings
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(['shells/vite-crx/surfaces/devtools-panel', 'shells/vite-crx/surfaces/popup']);
});

it('finds a sibling setting a value again at a different value', () => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [
          { source: 'shells/vite-crx/surfaces/devtools-panel', share: { place: { naming: 'camel' } } },
          { source: 'shells/vite-crx/surfaces/popup', share: { place: { naming: 'kebab' } } },
        ],
      },
    ],
  };

  const findings = shareClashCheck(tree);

  expect(findings).toEqual([{
    check: 'share-clash',
    path: 'shells/vite-crx/surfaces/popup',
    detail: 'place.naming is "camel" in one drawer and "kebab" in another',
  }]);
});

it('folds each project\'s shares on their own, so two projects may set one scalar differently', () => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: 'apps/web',
        shares: [
          {
            source: 'shells/vite-react',
            share: { port: 5173 },
          },
        ],
      },
      {
        dir: 'apps/site',
        shares: [
          {
            source: 'shells/next',
            share: { port: 3000 },
          },
          {
            source: 'shells/next/styling/css',
            share: { port: 3001 },
          },
        ],
      },
    ],
  };

  const findings = shareClashCheck(tree);
  const paths = findings
    .map((finding) => {
      return finding.path;
    });

  expect(paths).toEqual(['shells/next/styling/css']);
});

it('passes a list a folder sets again as its ancestor set it', () => {
  const tree = {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [
          { source: 'shells/vite-crx', share: { gitignore: ['dist'] } },
          { source: 'shells/vite-crx/surfaces/popup', share: { gitignore: ['dist'] } },
        ],
      },
    ],
  };

  const findings = shareClashCheck(tree);

  expect(findings).toEqual([]);
});
