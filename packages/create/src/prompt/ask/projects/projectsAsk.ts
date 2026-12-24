import { partition, range } from 'es-toolkit';

import { MAX_PROJECTS } from '@config/constants';

import { type Question } from '@choices/read/manifest/manifestReader';
import { type RawProject, type RawProjects } from '@resolve/types';
import { type Prompter } from '@terminal';

import { NO_SHELL } from '../../constants';
import { uncancelled } from '../../utils/cancelUtils';
import { projectAsk } from '../project/projectAsk';
import { questionsAsk } from '../questions/questionsAsk';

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

const nameAsk = async (
  prompter: Prompter,
  position: number,
  taken: readonly string[],
  nameErrorOf: NameErrorOf,
): Promise<string> => {
  const answer = await prompter.text({
    message: `Project ${String(position)} name`,
    initialValue: '',
    validate: (value) => {
      return nameErrorOf(value, taken);
    },
  });

  return uncancelled(prompter, answer);
};

// The layout, then each project in turn, one prompt at a time; a monorepo's workspace questions come once, last.
export const projectsAsk = async (
  prompter: Prompter,
  questions: readonly Question[],
  nameErrorOf: NameErrorOf,
): Promise<RawProjects> => {
  const layoutQuestions = questions
    .filter((question) => {
      return question.key === 'layout';
    });
  const laidOut = await questionsAsk(prompter, layoutQuestions, NO_SHELL, {});
  const count = laidOut.layout === 'monorepo' ? await countAsk(prompter) : 1;

  if (count === 1) {
    const answered = await projectAsk(prompter, questions, laidOut);
    const unnamed: RawProjects = [{ answered }];

    return unnamed;
  }

  const [workspaceQuestions, projectQuestions] = partition(questions, (question) => {
    return question.scope === 'workspace';
  });
  const taken: string[] = [];

  const namedAsk = async (position: number): Promise<RawProject> => {
    const name = await nameAsk(prompter, position, taken, nameErrorOf);
    const answered = await projectAsk(prompter, projectQuestions, laidOut);

    taken.push(name);

    const named: RawProject = {
      name,
      answered,
    };

    return named;
  };

  const first = await namedAsk(1);
  const rest: RawProject[] = [];

  for (const position of range(2, count + 1)) {
    const project = await namedAsk(position);

    rest.push(project);
  }

  const shared = await questionsAsk(prompter, workspaceQuestions, NO_SHELL, laidOut);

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
