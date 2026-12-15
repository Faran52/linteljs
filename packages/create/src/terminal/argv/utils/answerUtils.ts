import { type parseArgs } from 'node:util';

import { isString } from 'es-toolkit';

import { type Answered, type Question } from '@choices/read/manifest/manifestReader';

type ArgToken = NonNullable<ReturnType<typeof parseArgs>['tokens']>[number];

interface AnswerOption {
  type: 'string';
}

export interface ProjectFlags {
  name: string;
  answers: Answered;
}

export interface WalkedAnswers {
  answers: Answered;
  projects: ProjectFlags[];
  // Project answer flags given before the first `--project`.
  strays: string[];
}

export const answerOptions = (questions: readonly Question[]): Record<string, AnswerOption> => {
  const options = questions
    .map(({ flag }): [string, AnswerOption] => {
      const option: [string, AnswerOption] = [flag, { type: 'string' }];

      return option;
    });

  return Object.fromEntries(options);
};

// An empty value is how a list flag says none, and `''.split(',')` would answer `['']`.
const answerOf = (answers: Answered, question: Question, value: string): string | string[] => {
  if (question.kind === 'choice') {
    return value;
  }

  const items = value
    .split(',')
    .filter((item) => {
      return item !== '';
    });
  const listed = [answers[question.key]]
    .flat()
    .filter(isString);

  const joined = [...listed, ...items];

  return joined;
};

// `parseArgs` keeps no order, so the tokens are walked: each `--project` opens a group its project answers join.
export const walkedAnswers = (tokens: readonly ArgToken[], questions: readonly Question[]): WalkedAnswers => {
  const entries = questions
    .map((question): [string, Question] => {
      const entry: [string, Question] = [question.flag, question];

      return entry;
    });
  const byFlag = new Map(entries);
  const workspace: Answered = {};
  const loose: Answered = {};
  const projects: ProjectFlags[] = [];
  const strays: string[] = [];

  for (const token of tokens) {
    if (token.kind !== 'option' || token.value === undefined) {
      continue;
    }

    const { name, value } = token;
    const question = byFlag.get(name);
    const project = projects.at(-1);

    if (name === 'project') {
      projects.push({
        name: value,
        answers: {},
      });
    }
    else if (question?.scope === 'workspace') {
      workspace[question.key] = answerOf(workspace, question, value);
    }
    else if (question !== undefined && project !== undefined) {
      project.answers[question.key] = answerOf(project.answers, question, value);
    }
    else if (question !== undefined) {
      loose[question.key] = answerOf(loose, question, value);
      strays.push(`--${name}`);
    }
  }

  const walked: WalkedAnswers = projects.length === 0
    ? {
        answers: {
          ...workspace,
          ...loose,
        },
        projects,
        strays: [],
      }
    : {
        answers: {
          layout: 'monorepo',
          ...workspace,
        },
        projects,
        strays,
      };

  return walked;
};
