import { expect, it } from 'vitest';

import { type Tree } from '../../../verify/constants';
import { type World } from '../../types';

import { type RunnerSwitch, runnerSwitchRun } from './runnerSwitchRun';

const MANIFEST = 'apps/mobile/package.json';

const manifestOf = (...names: string[]): string => {
  const entries = names
    .map((name) => {
      const entry: [string, string] = [name, '^1.0.0'];

      return entry;
    });

  return JSON.stringify({ devDependencies: Object.fromEntries(entries) });
};

const switchOf = (planned: string, current: string | null): RunnerSwitch | undefined => {
  const tree: Tree = {
    writes: [
      {
        path: 'package.json',
        content: manifestOf('husky'),
        source: 'common',
      },
      {
        path: MANIFEST,
        content: planned,
        source: 'shells/expo',
      },
    ],
    projects: [
      {
        dir: 'apps/gone',
        shares: [],
      },
      {
        dir: 'apps/mobile',
        shares: [],
      },
    ],
  };
  const world: World = new Map([['apps/gone/package.json', manifestOf('vitest')], [MANIFEST, current]]);

  return runnerSwitchRun(tree, world);
};

it('names the project on another runner than the Tree\'s, and both runners', () => {
  const switched = switchOf(manifestOf('jest', 'jest-expo'), manifestOf('vitest'));

  expect(switched).toStrictEqual({
    dir: 'apps/mobile',
    from: 'vitest',
    to: 'jest',
  });
});

it.each<[string, string, string | null]>([
  [
    'is on the Tree\'s runner',
    manifestOf('vitest'),
    manifestOf('vitest'),
  ],
  [
    'has the Tree\'s runner beside another',
    manifestOf('jest'),
    manifestOf('vitest', 'jest'),
  ],
  [
    'installs no runner',
    manifestOf('jest'),
    '{}',
  ],
  [
    'is planned with no runner',
    manifestOf('eslint'),
    manifestOf('vitest'),
  ],
  [
    'has no package.json',
    manifestOf('jest'),
    null,
  ],
])('finds no switch where the project %s', (_, planned, current) => {
  const switched = switchOf(planned, current);

  expect(switched).toBeUndefined();
});

it('names the manifest it cannot read', () => {
  const run = (): RunnerSwitch | undefined => {
    const planned = manifestOf('jest');

    return switchOf(planned, '// mine\n{}');
  };

  expect(run).toThrow(`${MANIFEST} must be plain JSON`);
});
