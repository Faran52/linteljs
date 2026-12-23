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
  { rootName, host }: RecordedWorkspace,
  projects: RawProjects,
  install: boolean,
): RawAnswers => {
  const raw: RawAnswers = {
    directory,
    ...(rootName === undefined ? {} : { workspaceName: rootName.replace(/-workspace$/u, '') }),
    projects,
    host,
    install,
  };

  return raw;
};
