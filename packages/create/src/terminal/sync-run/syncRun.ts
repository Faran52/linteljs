import { uniq } from 'es-toolkit';

import { changesWrite } from '@apply/write/changes/changesWrite';
import { Refused } from '@choices/errors/refused/refusedError';
import { type Question } from '@choices/read/manifest/manifestReader';
import { worldReader } from '@reconcile/read/world/worldReader';
import { agentFilesRun } from '@reconcile/run/agent-files/agentFilesRun';

import { projectPlan } from '../project-plan/projectPlan';
import { type MainDeps } from '../types';
import { missingNoticesOf } from '../utils/missingNoticeUtils';
import { recordedRawOf, recordedRead } from '../utils/recordedUtils';
import { staged } from '../utils/stageUtils';

import { SYNC_NEEDS_YES, UP_TO_DATE } from './constants';
import { type Decision, decisionOf } from './utils/decisionUtils';
import { draftsOf, isSettled } from './utils/draftUtils';
import { expoNoticesOf } from './utils/expoNoticeUtils';
import { typescriptCheck } from './utils/typescriptUtils';

// Brings the workspace at `deps.cwd` up to date with the answers its config records. Every step is asked before the
// first write, so a cancelled run leaves the workspace as it was.
export const syncRun = async (isYes: boolean, questions: readonly Question[], deps: MainDeps): Promise<void> => {
  const { cwd, printer: sink } = deps;
  const { workspace, catalogOf } = await recordedRead(cwd, questions);
  const raw = recordedRawOf(cwd, workspace, workspace.projects);
  const { plan, tree } = await projectPlan({
    raw,
    questions,
    catalogOf,
  }, sink);
  const world = await worldReader(tree, cwd);

  typescriptCheck(tree, world);

  const agentFiles = agentFilesRun(tree, world);
  const drafts = await draftsOf(tree, world, cwd);
  const leftNotices = [...missingNoticesOf(tree, world), ...expoNoticesOf(plan, world)];

  if (agentFiles.length === 0 && drafts.every(isSettled)) {
    const notices = leftNotices.length === 0 ? [UP_TO_DATE] : leftNotices;

    for (const notice of notices) {
      sink.notice(notice);
    }

    return;
  }

  const decisions: Decision[] = [];

  for (const draft of drafts) {
    const decision = await decisionOf(draft, isYes, deps);

    decisions.push(decision);
  }

  const decided = decisions
    .flatMap(({ changes }) => {
      return changes;
    });
  const changes = [...agentFiles, ...decided];

  if (changes.length > 0) {
    await staged(sink, 'Write', async () => {
      await changesWrite(changes, cwd, () => {
        return true;
      }, sink.notice, isYes);
    });
  }

  const written = changes
    .filter(({ kind }) => {
      return kind !== 'remove';
    })
    .map(({ path }) => {
      return path;
    });

  for (const path of uniq(written)) {
    sink.notice(`Wrote ${path}`);
  }

  const needsInstall = decisions
    .some(({ addsPeers }) => {
      return addsPeers;
    });

  if (needsInstall) {
    sink.notice(`Install the lint dependencies:\n  ${plan.workspace.packageManager} install`);
  }

  for (const notice of leftNotices) {
    sink.notice(notice);
  }

  const isBlocked = decisions
    .some((decision) => {
      return decision.isBlocked;
    });

  if (isBlocked) {
    throw new Refused(SYNC_NEEDS_YES);
  }
};
