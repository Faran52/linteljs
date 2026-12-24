import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { type Testing } from '@config/vocabulary';

import { textOf } from '@utils/contentUtils';

import { type Tree } from '../../../verify/constants';
import { type World } from '../../types';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';

export interface RunnerSwitch {
  readonly dir: string;
  readonly from: Testing;
  readonly to: Testing;
}

// Each is the name of its package too.
const RUNNERS: readonly Testing[] = ['vitest', 'jest'];

const runnersIn = (text: string, path: string): Testing[] => {
  const manifest = jsonObjectOf(text, path);
  const devDependencies = objectAt(manifest, 'devDependencies', path);

  return RUNNERS
    .filter((runner) => {
      return Object.hasOwn(devDependencies, runner);
    });
};

// The first project on another runner than the Tree's, whose suites, setup and scripts a sync would strand.
export const runnerSwitchRun = (tree: Tree, world: World): RunnerSwitch | undefined => {
  return tree.projects
    .map(({ dir }) => {
      const path = posix.join(dir, 'package.json');
      const planned = tree.writes
        .find((write) => {
          return write.path === path;
        });
      const current = world.get(path);

      if (planned === undefined || !isString(current)) {
        return undefined;
      }

      const [to] = runnersIn(textOf(planned.content), path);
      const installed = runnersIn(current, path);
      const [from] = installed;

      if (to === undefined || from === undefined || installed.includes(to)) {
        return undefined;
      }

      const switched: RunnerSwitch = {
        dir,
        from,
        to,
      };

      return switched;
    })
    .find((switched) => {
      return switched !== undefined;
    });
};
