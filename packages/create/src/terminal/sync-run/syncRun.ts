import { uniq } from 'es-toolkit';

import { changesWrite } from '@apply/write/changes/changesWrite';
import { Refused } from '@choices/errors/refused/refusedError';
import { type Question } from '@choices/read/manifest/manifestReader';
import { worldReader } from '@reconcile/read/world/worldReader';
import { agentFilesRun } from '@reconcile/run/agent-files/agentFilesRun';
import { typescriptPinsRun } from '@reconcile/run/typescript-pins/typescriptPinsRun';

import { projectPlan } from '../project-plan/projectPlan';
import { type MainDeps } from '../types';
import { recordedRawOf, recordedRead } from '../utils/recordedUtils';
import { isFloorMissed } from '../utils/requiredVersionUtils';
import { runnerCheck } from '../utils/runnerUtils';
import { staged } from '../utils/stageUtils';

import { SYNC_NEEDS_YES, UP_TO_DATE } from './constants';
import { type Decision, decisionOf } from './utils/decisionUtils';
import { draftsOf, isSettled } from './utils/draftUtils';
import { expoNoticesOf } from './utils/expoNoticeUtils';
import { ownRangeOf, typescriptMoveOf } from './utils/typescriptUtils';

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
  const found = await worldReader(tree, cwd);
  const world = ownRangeOf(tree, found);

  runnerCheck(tree, world, 'sync');

  const agentFiles = agentFilesRun(tree, world);
  const drafts = await draftsOf(tree, world, cwd);
  const typescript = await typescriptMoveOf(tree, world, cwd);
  const unpinned = typescriptPinsRun(world, [], isFloorMissed);
  const isPinned = unpinned.changes.length > 0;
  const expoNotices = expoNoticesOf(plan, world);

  if (!isPinned && agentFiles.length === 0 && drafts.every(isSettled)) {
    const notices = expoNotices.length === 0 ? [UP_TO_DATE] : expoNotices;

    for (const notice of notices) {
      sink.notice(notice);
    }

    return;
  }

  if (typescript.stops.length > 0) {
    const stopped = typescript.stops.join('\n');

    throw new Refused(stopped);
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
  const { changes, notices: pinned } = typescriptPinsRun(world, [...agentFiles, ...decided], isFloorMissed);

  if (changes.length > 0) {
    await staged(sink, 'Write', async () => {
      await changesWrite(changes, cwd, () => {
        return true;
      }, sink.notice, isYes);

      await changesWrite(typescript.changes, cwd, () => {
        return true;
      }, sink.notice, true);
    });
  }

  const written = [...changes, ...typescript.changes]
    .filter(({ kind }) => {
      return kind !== 'remove';
    })
    .map(({ path }) => {
      return path;
    });

  for (const path of uniq(written)) {
    sink.notice(`Wrote ${path}`);
  }

  const needsInstall = pinned.length > 0 || decisions
    .some(({ addsPeers }) => {
      return addsPeers;
    });

  if (needsInstall) {
    sink.notice(`Install the lint dependencies:\n  ${plan.workspace.packageManager} install`);
  }

  const said = [
    ...pinned,
    ...typescript.notices,
    ...expoNotices,
  ];

  for (const notice of said) {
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
