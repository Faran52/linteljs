import { join } from 'node:path';

import { MAX_PROJECTS } from '@config/constants';

import { entryExists } from '@disk';

import { Refused } from '../../errors/refused/refusedError';
import { type RecordedWorkspace } from '../../read/workspace/workspaceReader';

const PARENTS = ['apps', 'packages'];

// Whatever would leave the workspace two projects of one name, or a project over files already there.
export const additionCheck = async (
  root: string,
  name: string,
  {
    rootName,
    answers,
    projects,
  }: RecordedWorkspace,
): Promise<void> => {
  if (answers.layout !== 'monorepo') {
    throw new Refused('--add writes into a monorepo, and linteljs.config.json records a single repo');
  }

  const isRecorded = projects
    .some((project) => {
      return project.name === name;
    });

  if (isRecorded) {
    throw new Refused(`${name} is a project already: --add writes a new one`);
  }

  if (name === rootName) {
    throw new Refused(`project name "${name}" is the root package's`);
  }

  if (projects.length >= MAX_PROJECTS) {
    throw new Refused(`a monorepo holds 1 to ${String(MAX_PROJECTS)} projects, and this one is full`);
  }

  for (const parent of PARENTS) {
    const isTaken = await entryExists(join(root, parent, name));

    if (isTaken) {
      throw new Refused(`${parent}/${name} exists already: --add writes a new project`);
    }
  }
};
