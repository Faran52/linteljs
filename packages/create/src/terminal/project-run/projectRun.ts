import { stepsRun } from '@apply/run/steps/stepsRun';
import { changesWrite } from '@apply/write/changes/changesWrite';
import { treeBuild } from '@assemble/build/tree/treeBuild';
import { type CatalogOf } from '@choices/read/catalogs/catalogsReader';
import { type Question } from '@choices/read/manifest/manifestReader';
import { configRecord } from '@choices/record/config/configRecord';
import { shellOffersOf } from '@choices/utils/shellUtils';
import { freeBackup, TEMPLATES_ROOT } from '@disk';
import { worldReader } from '@reconcile/read/world/worldReader';
import { additionRun } from '@reconcile/run/addition/additionRun';
import { changesRun } from '@reconcile/run/changes/changesRun';
import { type Change } from '@reconcile/types';
import { planResolve } from '@resolve/plan/planResolve';
import { type Plan, type RawAnswers } from '@resolve/types';

import { checksRun } from '../../verify/run/checks/checksRun';
import { confirm } from '../confirm/confirm';
import { type Printer } from '../printer/printer';
import { type MainDeps, type Prompter } from '../types';

export interface ProjectRun {
  raw: RawAnswers;
  questions: readonly Question[];
  catalogOf: CatalogOf;
  isYes: boolean;
  // The one project an --add writes; every other is planned, and left as it is.
  added?: string;
}

const staged = async <T>(sink: Printer, label: string, run: () => Promise<T>): Promise<T> => {
  const started = performance.now();

  sink.stage(label);

  const done = await run();

  sink.stageDone(label, performance.now() - started);

  return done;
};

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

  const { plan, tree } = await staged(sink, 'Plan', async () => {
    const resolved = planResolve(raw, questions, catalogOf);
    const record = configRecord(resolved, (recorded) => {
      const catalog = catalogOf(recorded);

      return shellOffersOf(questions, catalog);
    });
    const built = await treeBuild(TEMPLATES_ROOT, questions, resolved, record);
    const planned = {
      plan: resolved,
      tree: built,
    };

    return planned;
  });

  const findings = checksRun(tree);

  if (findings.length > 0) {
    for (const finding of findings) {
      sink.notice(`${finding.check} ${finding.path}: ${finding.detail}`);
    }

    throw new Error(`The planned tree failed ${String(findings.length)} check(s): nothing was written.`);
  }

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
