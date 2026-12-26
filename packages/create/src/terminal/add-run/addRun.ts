import { additionCheck } from '@choices/check/addition/additionCheck';
import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import { projectAsk } from '@prompt/ask/project/projectAsk';

import { defaultsPrompter } from '../defaults-prompter/defaultsPrompter';
import { projectRun } from '../project-run/projectRun';
import { type MainDeps } from '../types';
import { recordedRawOf, recordedRead } from '../utils/recordedUtils';

export interface Addition {
  name: string;
  // The new project's answers; the workspace's are on record.
  answers: Answered;
  yes: boolean;
  install: boolean;
}

// One more project in the workspace at `deps.cwd`, on the package manager and the answers its config records.
export const addRun = async (
  {
    name,
    answers,
    yes,
    install,
  }: Addition,
  questions: readonly Question[],
  deps: MainDeps,
): Promise<void> => {
  const { workspace, catalogOf } = await recordedRead(deps.cwd, questions);

  await additionCheck(deps.cwd, name, workspace);

  const prompter = yes ? defaultsPrompter : deps.prompter;
  const answered = await projectAsk(prompter, questions, {
    ...answers,
    ...workspace.answers,
  });
  const added = {
    name,
    answered,
  };

  await projectRun({
    raw: {
      ...recordedRawOf(deps.cwd, workspace, [...workspace.projects, added]),
      install,
    },
    questions,
    catalogOf,
    isYes: yes,
    added: name,
  }, deps);
};
