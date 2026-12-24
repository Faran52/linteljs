import { basename } from 'node:path';

import { isString, uniq } from 'es-toolkit';

import { type Layout } from '@config/vocabulary';

import { projectNameOf } from '@utils/nameUtils';

import { PROJECT_NAME_PATTERN } from '@answers/constants';
import { answersCheck } from '@choices/check/answers/answersCheck';
import { Refused } from '@choices/errors/refused/refusedError';
import { type CatalogOf } from '@choices/read/catalogs/catalogsReader';
import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import { shellOf } from '@choices/utils/shellUtils';

import { STEPS } from '../constants';
import {
  type Plan,
  type PlannedProject,
  type RawAnswers,
  type RawProject,
} from '../types';

const checkedName = (name: string): string => {
  if (!new RegExp(PROJECT_NAME_PATTERN).test(name)) {
    throw new Refused(`project name "${name}" does not match ${PROJECT_NAME_PATTERN}`);
  }

  return name;
};

// A manifest is read from disk, so it may name a layout this code does not know.
const layoutOf = ({ layout }: Answered): Layout => {
  if (layout !== 'single' && layout !== 'monorepo') {
    throw new Refused('the answers name no known layout');
  }

  return layout;
};

// The workspace's lists are recorded once, and their default may differ by shell: each project takes what any picks.
const sharedListsOf = (questions: readonly Question[], projects: readonly PlannedProject[]): Answered => {
  const entries = questions
    .filter(({ scope, kind }) => {
      return scope === 'workspace' && kind === 'multi';
    })
    .map(({ key }) => {
      const picked = projects
        .flatMap(({ answers }) => {
          return answers[key];
        })
        .filter(isString);
      const entry: [string, string[]] = [key, uniq(picked)];

      return entry;
    });

  return Object.fromEntries(entries);
};

export const planResolve = (raw: RawAnswers, questions: readonly Question[], catalogOf: CatalogOf): Plan => {
  const { directory, workspaceName: givenName = basename(directory) } = raw;
  const kebabName = projectNameOf(givenName);
  const workspaceName = checkedName(kebabName);
  const { workspaceName: packageName = workspaceName } = raw;

  const projectOf = ({ name = workspaceName, answered }: RawProject): PlannedProject => {
    const { target } = answered;

    if (typeof target !== 'string') {
      throw new Refused('the answers name no single target');
    }

    if (name === `${workspaceName}-workspace`) {
      throw new Refused(`project name "${name}" is the root package's`);
    }

    const answers = answersCheck(questions, catalogOf(target), answered);
    const group = target === 'typescript' ? 'packages' : 'apps';
    const project: PlannedProject = {
      name: checkedName(name),
      dir: layoutOf(answers) === 'single' ? '.' : `${group}/${name}`,
      shell: shellOf(questions, target),
      answers,
    };

    return project;
  };

  const [first, ...rest] = raw.projects;
  const planned = projectOf(first);
  const others = rest.map(projectOf);
  const shared = sharedListsOf(questions, [planned, ...others]);

  const sharedInto = (project: PlannedProject): PlannedProject => {
    const joined: PlannedProject = {
      ...project,
      answers: {
        ...project.answers,
        ...shared,
      },
    };

    return joined;
  };

  const steps = STEPS
    .filter((step) => {
      return raw.install === true || step.id !== 'install';
    });
  const plan: Plan = {
    workspace: {
      name: workspaceName,
      packageName,
      layout: layoutOf(planned.answers),
      ...raw.host,
    },
    projects: [sharedInto(planned), ...others.map(sharedInto)],
    steps,
  };

  return plan;
};
