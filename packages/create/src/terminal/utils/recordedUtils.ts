import { type CatalogOf, catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { type Question } from '@choices/read/manifest/manifestReader';
import { type RecordedWorkspace, workspaceReader } from '@choices/read/workspace/workspaceReader';
import { TEMPLATES_ROOT } from '@disk';
import { type RawAnswers, type RawProjects } from '@resolve/types';

export interface Recorded {
  workspace: RecordedWorkspace;
  catalogOf: CatalogOf;
}

export const recordedRead = async (root: string, questions: readonly Question[]): Promise<Recorded> => {
  const targets = questions
    .filter((question) => {
      return question.key === 'target';
    })
    .flatMap(({ values }) => {
      return Object.keys(values);
    });
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targets);
  const workspace = await workspaceReader(root, questions, catalogOf);
  const recorded: Recorded = {
    workspace,
    catalogOf,
  };

  return recorded;
};

// On the workspace's own name and package manager, whatever the directory and the manager that runs this.
export const recordedRawOf = (
  directory: string,
  {
    rootName,
    answers,
    host,
  }: RecordedWorkspace,
  projects: RawProjects,
): RawAnswers => {
  // Only a monorepo's root package carries the suffix.
  const workspaceName = answers.layout === 'single' ? rootName : rootName?.replace(/-workspace$/u, '');
  const raw: RawAnswers = {
    directory,
    ...(workspaceName === undefined ? {} : { workspaceName }),
    projects,
    host,
  };

  return raw;
};
