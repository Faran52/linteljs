import { additionCheck } from '@choices/check/addition/additionCheck';
import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import { workspaceReader } from '@choices/read/workspace/workspaceReader';
import { TEMPLATES_ROOT } from '@disk';
import { projectAsk } from '@prompt/ask/project/projectAsk';

import { defaultsPrompter } from '../defaults-prompter/defaultsPrompter';
import { projectRun } from '../project-run/projectRun';
import { type MainDeps } from '../types';

export interface Addition {
  name: string;
  // The new project's answers; the workspace's are on record.
  answers: Answered;
  yes: boolean;
  install: boolean;
}

// One more project in the monorepo at `deps.cwd`, on the package manager and the answers its config records.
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
  const targets = questions
    .filter((question) => {
      return question.key === 'target';
    })
    .flatMap(({ values }) => {
      return Object.keys(values);
    });
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targets);
  const workspace = await workspaceReader(deps.cwd, questions, catalogOf);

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
      directory: deps.cwd,
      ...(workspace.rootName === undefined ? {} : { workspaceName: workspace.rootName.replace(/-workspace$/u, '') }),
      projects: [...workspace.projects, added],
      host: workspace.host,
      install,
    },
    questions,
    catalogOf,
    isYes: yes,
    added: name,
  }, deps);
};
