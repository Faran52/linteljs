import { partition, range } from 'es-toolkit';

import { MAX_PROJECTS } from '@config/constants';

import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { type Question } from '@choices/read/manifest/manifestReader';
import { sharedDefaulted } from '@choices/utils/defaultUtils';
import { targetOf } from '@choices/utils/shellUtils';
import { TEMPLATES_ROOT } from '@disk';
import { type RawProject, type RawProjects } from '@resolve/types';
import { type Prompter } from '@terminal';

import { NO_SHELL } from '../../constants';
import { uncancelled } from '../../utils/cancelUtils';
import { nameAsk } from '../name/nameAsk';
import { projectAsk } from '../project/projectAsk';
import { questionsAsk } from '../questions/questionsAsk';

interface NamedProject extends RawProject {
  readonly name: string;
}

export type NameErrorOf = (name: string, taken: readonly string[]) => string | undefined;

const countError = (value: string): string | undefined => {
  const count = Number(value);
  const isCount = /^\d+$/u.test(value) && count >= 1 && count <= MAX_PROJECTS;

  return isCount ? undefined : `Enter a number from 1 to ${String(MAX_PROJECTS)}.`;
};

const countAsk = async (prompter: Prompter): Promise<number> => {
  const answer = await prompter.text({
    message: 'How many projects?',
    initialValue: '1',
    validate: countError,
  });
  const count = uncancelled(prompter, answer);

  return Number(count);
};

// The layout, a monorepo's count, then each project in turn, one prompt at a time; the workspace's other questions come
// once, last.
export const projectsAsk = async (
  prompter: Prompter,
  questions: readonly Question[],
  nameErrorOf: NameErrorOf,
): Promise<RawProjects> => {
  const layoutQuestions = questions
    .filter(({ key }) => {
      return key === 'layout';
    });
  const laidOut = await questionsAsk(prompter, layoutQuestions, NO_SHELL, {});
  const count = laidOut.layout === 'single' ? 1 : await countAsk(prompter);

  if (count === 1) {
    const answered = await projectAsk(prompter, questions, laidOut);
    const unnamed: RawProjects = [{ answered }];

    return unnamed;
  }

  const [workspaceQuestions, projectQuestions] = partition(questions, (question) => {
    return question.scope === 'workspace';
  });

  const namedAsk = async (position: number, ...earlier: NamedProject[]): Promise<NamedProject> => {
    const taken = earlier
      .map(({ name }) => {
        return name;
      });
    const name = await nameAsk(prompter, `Project ${String(position)} name`, (value) => {
      return nameErrorOf(value, taken);
    });
    const answered = await projectAsk(prompter, projectQuestions, laidOut);

    const named: NamedProject = {
      name,
      answered,
    };

    return named;
  };

  const first = await namedAsk(1);
  const rest: NamedProject[] = [];

  for (const position of range(2, count + 1)) {
    const project = await namedAsk(position, first, ...rest);

    rest.push(project);
  }

  const targets = [first, ...rest]
    .map(({ answered }) => {
      return targetOf(answered);
    });
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targets);
  const catalogs = targets.map(catalogOf);
  const sharedQuestions = workspaceQuestions
    .map((question) => {
      return sharedDefaulted(question, catalogs);
    });
  const shared = await questionsAsk(prompter, sharedQuestions, NO_SHELL, laidOut);

  const sharedInto = (project: RawProject): RawProject => {
    const joined: RawProject = {
      ...project,
      answered: {
        ...project.answered,
        ...shared,
      },
    };

    return joined;
  };

  const asked: RawProjects = [sharedInto(first), ...rest.map(sharedInto)];

  return asked;
};
