import {
  expect,
  it,
} from 'vitest';

import { shareClashCheck } from './shareClashCheck';

it('finds every scalar and script set twice at different values, naming the later folder', () => {
  const tree = {
    writes: [],
    shares: [
      { source: 'shells/vite-react', share: { scripts: { dev: 'vite' }, place: { naming: 'camel' } } },
      { source: 'shells/vite-react/store/redux', share: { scripts: { dev: 'vite --host' } } },
      {
        source: 'shells/vite-react/styling/css',
        share: { place: { naming: 'kebab' }, scripts: { dev: 'vite --open' } },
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
    shares: [
      { source: 'shells/vite-react', share: { scripts: { dev: 'vite', check: ['lint'] }, gitignore: ['dist'] } },
      {
        source: 'shells/vite-react/testing/vitest',
        share: { scripts: { test: 'vitest', check: ['lint', 'test'] }, gitignore: ['dist', 'coverage'] },
      },
    ],
  };

  const findings = shareClashCheck(tree);

  expect(findings).toEqual([]);
});
