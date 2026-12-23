import { changesWrite } from '@apply/write/changes/changesWrite';
import { Refused } from '@choices/errors/refused/refusedError';
import { type Question } from '@choices/read/manifest/manifestReader';
import { worldReader } from '@reconcile/read/world/worldReader';
import { agentFilesRun } from '@reconcile/run/agent-files/agentFilesRun';
import { type RunnerSwitch, runnerSwitchRun } from '@reconcile/run/runner-switch/runnerSwitchRun';

import { projectPlan } from '../project-plan/projectPlan';
import { type MainDeps } from '../types';
import { recordedRawOf, recordedRead } from '../utils/recordedUtils';
import { staged } from '../utils/stageUtils';

const switchRefusal = ({
  dir,
  from,
  to,
}: RunnerSwitch): string => {
  const prefix = dir === '.' ? '' : `${dir}: `;

  const sentences = [
    `${prefix}nothing was written: this project runs its suites on ${from}, and linteljs now runs them on ${to}.`,
    'sync changes no runner, since the suites, setup and test scripts are the project\'s.',
    `Port them to ${to}, swap the dependencies, and run sync again.`,
  ];

  return sentences.join(' ');
};

// Brings the workspace at `deps.cwd` up to date with the answers its config records.
export const syncRun = async (questions: readonly Question[], deps: MainDeps): Promise<void> => {
  const { cwd, printer: sink } = deps;
  const { workspace, catalogOf } = await recordedRead(cwd, questions);
  const raw = recordedRawOf(cwd, workspace, workspace.projects, false);
  const { tree } = await projectPlan({
    raw,
    questions,
    catalogOf,
  }, sink);
  const world = await worldReader(tree, cwd);
  const switched = runnerSwitchRun(tree, world);

  if (switched !== undefined) {
    const refusal = switchRefusal(switched);

    throw new Refused(refusal);
  }

  const changes = agentFilesRun(tree, world);

  if (changes.length === 0) {
    sink.notice('Everything is already up to date.');

    return;
  }

  await staged(sink, 'Write', async () => {
    await changesWrite(changes, cwd, () => {
      return true;
    }, sink.notice);
  });

  for (const change of changes) {
    if (change.kind !== 'remove') {
      sink.notice(`Wrote ${change.path}`);
    }
  }
};
