import { stepsRun } from '@apply/run/steps/stepsRun';
import { changesWrite } from '@apply/write/changes/changesWrite';
import { freeBackup } from '@disk';
import { worldReader } from '@reconcile/read/world/worldReader';
import { additionRun } from '@reconcile/run/addition/additionRun';
import { changesRun } from '@reconcile/run/changes/changesRun';
import { typescriptPinsRun } from '@reconcile/run/typescript-pins/typescriptPinsRun';
import { type Change, type World } from '@reconcile/types';
import { type Plan } from '@resolve/types';

import { type Tree } from '../../verify/constants';
import { confirm } from '../confirm/confirm';
import { type Planning, projectPlan } from '../project-plan/projectPlan';
import { type MainDeps, type Prompter } from '../types';
import { missingNoticesOf } from '../utils/missingNoticeUtils';
import { staged } from '../utils/stageUtils';

import { agentsImportNoticesOf } from './utils/agentsNoticeUtils';
import { manifestNoticesOf } from './utils/manifestNoticeUtils';
import { pinNoticesOf } from './utils/pinNoticeUtils';
import { releaseAgeNoticesOf } from './utils/releaseAgeUtils';

// What a run writes, and what it says once that is written.
interface Outline {
  readonly changes: readonly Change[];
  readonly notices: readonly string[];
}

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
  if (isYes) {
    return () => {
      return true;
    };
  }

  const conflicts = changes
    .filter(({ kind }) => {
      return kind === 'conflict';
    });
  const replaced = new Set<string>();

  for (const { path } of conflicts) {
    const backup = await freeBackup(root, path);
    const question = `Replace ${path}? The current file is kept as ${backup}.`;
    const isReplaced = await confirm(prompter, question);

    if (isReplaced) {
      replaced.add(path);
    }
  }

  return (path) => {
    return replaced.has(path);
  };
};

const wholeOutline = async (tree: Tree, world: World, root: string): Promise<Outline> => {
  const merged = changesRun(tree, world);
  const manifest = manifestNoticesOf(world, merged);
  const { changes, notices: pinned } = typescriptPinsRun(world, merged);
  const releaseAge = await releaseAgeNoticesOf(root, world, changes);
  const outline: Outline = {
    changes,
    notices: [
      ...pinned,
      ...manifest,
      ...agentsImportNoticesOf(tree, world),
      ...releaseAge,
    ],
  };

  return outline;
};

const additionOutline = async (tree: Tree, world: World, dir: string, root: string): Promise<Outline> => {
  const merged = additionRun(tree, world, dir);
  const { changes, notices: pinned } = typescriptPinsRun(world, merged);
  const releaseAge = await releaseAgeNoticesOf(root, world, changes);
  const outline: Outline = {
    changes,
    notices: [
      ...pinned,
      ...missingNoticesOf(tree, world, dir),
      ...pinNoticesOf(tree, world, dir),
      ...releaseAge,
    ],
  };

  return outline;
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
    .find(({ packageName }) => {
      return packageName === added;
    });
  const world = await worldReader(tree, directory);
  const { changes, notices } = addition === undefined
    ? await wholeOutline(tree, world, directory)
    : await additionOutline(tree, world, addition.dir, directory);
  const approved = await approvalOf(changes, directory, deps.prompter, isYes);
  // The fix step lints each project it is given.
  const stepPlan: Plan = addition === undefined
    ? plan
    : {
        ...plan,
        projects: [addition],
      };

  await staged(sink, 'Write', async () => {
    await changesWrite(changes, directory, approved, sink.notice, isYes);
  });

  for (const notice of notices) {
    sink.notice(notice);
  }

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
