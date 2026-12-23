import { basename } from 'node:path';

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
  if (!new RegExp(PROJECT_NAME_PATTERN, 'v').test(name)) {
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

export const planResolve = (raw: RawAnswers, questions: readonly Question[], catalogOf: CatalogOf): Plan => {
  const { directory, workspaceName: givenName = basename(directory) } = raw;
  const kebabName = projectNameOf(givenName);
  const workspaceName = checkedName(kebabName);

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
  const steps = STEPS
    .filter((step) => {
      return raw.install || step.id !== 'install';
    });
  const plan: Plan = {
    workspace: {
      name: workspaceName,
      layout: layoutOf(planned.answers),
      ...raw.host,
    },
    projects: [planned, ...rest.map(projectOf)],
    steps,
  };

  return plan;
};
