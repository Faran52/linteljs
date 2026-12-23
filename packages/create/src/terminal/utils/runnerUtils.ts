import { Refused } from '@choices/errors/refused/refusedError';
import { runnerSwitchRun } from '@reconcile/run/runner-switch/runnerSwitchRun';
import { type World } from '@reconcile/types';

import { type Tree } from '../../verify/constants';

import { prefixOf } from './prefixUtils';

// Refused before the first write: a new runner would strand the suites, the setup and the test scripts.
export const runnerCheck = (tree: Tree, world: World, command: string): void => {
  const switched = runnerSwitchRun(tree, world);

  if (switched === undefined) {
    return;
  }

  const {
    dir,
    from,
    to,
  } = switched;
  const sentences = [
    `${prefixOf(dir)}nothing was written: this project runs its suites on ${from},`,
    `and linteljs now runs them on ${to}.`,
    `${command} changes no runner, since the suites, setup and test scripts are the project's.`,
    `Port them to ${to}, swap the dependencies, and run ${command} again.`,
  ];
  const refusal = sentences.join(' ');

  throw new Refused(refusal);
};
