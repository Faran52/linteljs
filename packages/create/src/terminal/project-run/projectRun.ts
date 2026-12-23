import { stepsRun } from '@apply/run/steps/stepsRun';
import { changesWrite } from '@apply/write/changes/changesWrite';
import { freeBackup } from '@disk';
import { worldReader } from '@reconcile/read/world/worldReader';
import { additionRun } from '@reconcile/run/addition/additionRun';
import { changesRun } from '@reconcile/run/changes/changesRun';
import { type Change } from '@reconcile/types';
import { type Plan } from '@resolve/types';

import { confirm } from '../confirm/confirm';
import { type Planning, projectPlan } from '../project-plan/projectPlan';
import { type MainDeps, type Prompter } from '../types';
import { staged } from '../utils/stageUtils';

export interface ProjectRun extends Planning {
  isYes: boolean;
  // The one project an --add writes; every other is planned, and left as it is.
  added?: string;
}

// A sync predicate for changesWrite, so every conflict is asked before the first write.
const approvalOf = async (
  changes: readonly Change[],
  root: string,
  prompter: Prompter,
  isYes: boolean,
): Promise<(path: string) => boolean> => {
  const conflicts = changes
    .filter((change) => {
      return change.kind === 'conflict';
    });

  if (isYes || conflicts.length === 0) {
    return () => {
      return true;
    };
  }

  const replaced = new Set<string>();

  for (const { path } of conflicts) {
    const backup = await freeBackup(root, path);
    const isReplaced = await confirm(prompter, `Replace ${path}? The current file is kept as ${backup}.`);

    if (isReplaced) {
      replaced.add(path);
    }
  }

  return (path) => {
    return replaced.has(path);
  };
};

// Plans the whole workspace, checks it, then writes and installs what the run is for.
export const projectRun = async (
  {
    raw,
    questions,
    catalogOf,
    isYes,
    added,
  }: ProjectRun,
  deps: MainDeps,
): Promise<void> => {
  const sink = deps.printer;

  const { plan, tree } = await projectPlan({
    raw,
    questions,
    catalogOf,
  }, sink);
  const { directory } = raw;
  const addition = plan.projects
    .find(({ name }) => {
      return name === added;
    });
  const world = await worldReader(tree, directory);
  const changes = addition === undefined ? changesRun(tree, world) : additionRun(tree, world, addition.dir);
  const approved = await approvalOf(changes, directory, deps.prompter, isYes);
  // The fix step lints each project it is given.
  const stepPlan: Plan = addition === undefined
    ? plan
    : {
        ...plan,
        projects: [addition],
      };

  await staged(sink, 'Write', async () => {
    await changesWrite(changes, directory, approved, sink.notice);
  });

  await staged(sink, 'Steps', async () => {
    await stepsRun({
      cwd: directory,
      plan: stepPlan,
      tree,
      output: sink.output,
      onNotice: sink.notice,
    });
  });
};
