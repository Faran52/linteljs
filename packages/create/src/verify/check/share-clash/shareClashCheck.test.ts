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

it('passes equal values and unions lists', () => {
  const tree = {
    writes: [],
    shares: [
      { source: 'shells/vite-react', share: { scripts: { dev: 'vite', check: ['lint'] }, gitignore: ['dist'] } },
      {
        source: 'shells/vite-react/testing/vitest',
        share: { scripts: { dev: 'vite', check: ['test'] }, gitignore: ['coverage'] },
      },
    ],
  };

  const findings = shareClashCheck(tree);

  expect(findings).toEqual([]);
});
