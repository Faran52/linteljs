import { expect, it } from 'vitest';

import { type World } from '@reconcile/types';

import { type Tree } from '../../verify/constants';

import { runnerCheck } from './runnerUtils';

const manifestOf = (runner: string): string => {
  return JSON.stringify({ devDependencies: { [runner]: '^1.0.0' } });
};

const TREE: Tree = {
  writes: [{
    path: 'package.json',
    content: manifestOf('jest'),
    source: 'shells/expo',
  }],
  projects: [{
    dir: '.',
    shares: [],
  }],
};

const checking = (runner: string) => {
  const manifest = manifestOf(runner);
  const world: World = new Map([['package.json', manifest]]);

  return (): void => {
    runnerCheck(TREE, world, 'create --existing');
  };
};

it('passes a project on the runner the Tree has', () => {
  const check = checking('jest');

  expect(check).not.toThrow();
});

it('refuses a project on another, naming both and the command to run again', () => {
  const check = checking('vitest');

  expect(check).toThrow(
    'nothing was written: this project runs its suites on vitest, and linteljs now runs them on jest. '
    + 'create --existing changes no runner, since the suites, setup and test scripts are the project\'s. '
    + 'Port them to jest, swap the dependencies, and run create --existing again.',
  );
});
