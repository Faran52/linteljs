import { uniq } from 'es-toolkit';

import { stepsRun } from '@apply/run/steps/stepsRun';
import { changesWrite } from '@apply/write/changes/changesWrite';
import { freeBackup } from '@disk';
import { worldReader } from '@reconcile/read/world/worldReader';
import { additionRun } from '@reconcile/run/addition/additionRun';
import { changesRun } from '@reconcile/run/changes/changesRun';
import { typescriptPinsRun } from '@reconcile/run/typescript-pins/typescriptPinsRun';
import {
  type Change,
  type World,
  type WrittenChange,
} from '@reconcile/types';
import { type Plan } from '@resolve/types';

import { type Tree } from '../../verify/constants';
import { confirm } from '../confirm/confirm';
import { type Planning, projectPlan } from '../project-plan/projectPlan';
import { type MainDeps, type Prompter } from '../types';
import { manifestNoticesOf } from '../utils/manifestNoticeUtils';
import { releaseAgeNoticesOf } from '../utils/releaseAgeUtils';
import { isRefusedTypescript } from '../utils/requiredVersionUtils';
import { staged } from '../utils/stageUtils';

import { pinNoticesOf } from './utils/pinNoticeUtils';

// What a run writes, and what it says once that is written.
export interface Outline {
  readonly changes: readonly Change[];
  readonly notices: readonly string[];
  // What a file moved aside gives up or gains, by its path, said only where the user lets it go.
  readonly replaced?: ReadonlyMap<string, string>;
}

export interface ProjectRun extends Planning {
  isYes: boolean;
  // The one project an --add writes; every other is planned, and left as it is.
  added?: string;
  // The whole Tree by default.
  outlineOf?: (tree: Tree, world: World) => Promise<Outline>;
}

const conflictsIn = (changes: readonly Change[]): WrittenChange[] => {
  return changes
    .filter((change): change is WrittenChange => {
      return change.kind === 'conflict';
    });
};

// One question per path written, whichever files move aside for it.
const questionOf = async (conflicts: readonly WrittenChange[], path: string, root: string): Promise<string> => {
  const replaced = conflicts
    .filter((conflict) => {
      return conflict.path === path;
    })
    .map(({ replaces = path }) => {
      return replaces;
    });
  const backups = await Promise.all(replaced
    .map(async (file) => {
      return await freeBackup(root, file);
    }));
  const [first] = replaced;
  const target = replaced.length === 1 && first === path ? '' : ` with ${path}`;
  const kept = backups.length === 1 ? 'The current file is' : 'The current files are';

  return `Replace ${replaced.join(', ')}${target}? ${kept} kept as ${backups.join(', ')}.`;
};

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

  const conflicts = conflictsIn(changes);
  const replaced = new Set<string>();

  const paths = uniq(conflicts
    .map(({ path }) => {
      return path;
    }));

  for (const path of paths) {
    const question = await questionOf(conflicts, path, root);
    const isReplaced = await confirm(prompter, question);

    if (isReplaced) {
      replaced.add(path);
    }
  }

  return (path) => {
    return replaced.has(path);
  };
};

// This run does not look for imports of a package it removes.
const REMOVED_ADVICE = '. Put back a removed one your code uses';

const wholeOutline = async (tree: Tree, world: World, root: string): Promise<Outline> => {
  const merged = changesRun(tree, world);
  const manifest = manifestNoticesOf(world, merged, new Set(), REMOVED_ADVICE);
  const { changes, notices: pinned } = typescriptPinsRun(world, merged, isRefusedTypescript);
  const releaseAge = await releaseAgeNoticesOf(root, world, changes);
  const outline: Outline = {
    changes,
    notices: [
      ...pinned,
      ...manifest,
      ...releaseAge,
    ],
  };

  return outline;
};

const additionOutline = async (tree: Tree, world: World, dir: string, root: string): Promise<Outline> => {
  const merged = additionRun(tree, world, dir);
  const { changes, notices: pinned } = typescriptPinsRun(world, merged, isRefusedTypescript);
  const releaseAge = await releaseAgeNoticesOf(root, world, changes);
  const outline: Outline = {
    changes,
    notices: [
      ...pinned,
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
    outlineOf,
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
  const whole = addition === undefined
    ? await wholeOutline(tree, world, directory)
    : await additionOutline(tree, world, addition.dir, directory);
  const {
    changes,
    notices,
    replaced = new Map<string, string>(),
  } = outlineOf === undefined ? whole : await outlineOf(tree, world);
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

  for (const [path, notice] of replaced) {
    if (approved(path)) {
      sink.notice(notice);
    }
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
