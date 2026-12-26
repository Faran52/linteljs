import { type Question } from '@choices/read/manifest/manifestReader';
import { type PlannedWorkspace } from '@resolve/types';

import { type TreeWrite } from '../../../../verify/constants';
import { type ReadmeProject, readmeWriter } from '../../../write/readme/readmeWriter';
import { type RuleProject } from '../../../write/utils/ruleGroupUtils';

import { writeOf } from './generatedUtils';
import { rootScriptsIn, scriptsIn } from './scriptUtils';

interface TargetedProject extends RuleProject {
  packageName: string;
  target: string;
}

const labelOf = (questions: readonly Question[], target: string): string => {
  const label = questions
    .find(({ key }) => {
      return key === 'target';
    })
    ?.values[target]
    ?.label;

  if (label === undefined) {
    throw new TypeError(`no target question names ${target}`);
  }

  return label;
};

// Read off the package.json files as they were written, so it names no command a project lacks.
export const readmeWriteOf = (
  { name, packageManager: manager }: PlannedWorkspace,
  questions: readonly Question[],
  projects: readonly TargetedProject[],
  writes: readonly TreeWrite[],
): TreeWrite => {
  const described = projects
    .map((project) => {
      const readmeProject: ReadmeProject = {
        name: project.name,
        packageName: project.packageName,
        dir: project.dir,
        answers: project.answers,
        label: labelOf(questions, project.target),
        scripts: scriptsIn(writes, project.dir),
      };

      return readmeProject;
    });
  const text = readmeWriter({
    name,
    manager,
    scripts: rootScriptsIn(writes),
    projects: described,
  });

  return writeOf('README.md', text, 'assemble/write/readme');
};
