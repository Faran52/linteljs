import { basename } from 'node:path';

import { projectNameOf } from '@utils/nameUtils';

import { PROJECT_NAME_PATTERN } from '@answers/constants';
import { answersCheck } from '@choices/check/answers/answersCheck';
import { Refused } from '@choices/errors/refused/refusedError';
import { type Catalog } from '@choices/read/catalog/catalogReader';
import { type Question } from '@choices/read/manifest/manifestReader';
import { shellOf } from '@choices/utils/shellUtils';

import { STEPS } from '../constants';
import { type Plan, type RawAnswers } from '../types';

export const planResolve = (raw: RawAnswers, questions: readonly Question[], catalog: Catalog): Plan => {
  const name = projectNameOf(basename(raw.directory));

  if (!new RegExp(PROJECT_NAME_PATTERN, 'v').test(name)) {
    throw new Refused(`project name "${name}" does not match ${PROJECT_NAME_PATTERN}`);
  }

  const answers = answersCheck(questions, catalog, raw.answered);
  const { layout, target } = answers;

  // A manifest is read from disk, so it may name a layout this code does not know.
  if (typeof target !== 'string' || (layout !== 'single' && layout !== 'monorepo')) {
    throw new Refused('the answers name no single target and known layout');
  }

  const group = target === 'typescript' ? 'packages' : 'apps';
  const dir = layout === 'single' ? '.' : `${group}/${name}`;

  const steps = STEPS
    .filter((step) => {
      return raw.install || step.id !== 'install';
    });
  const plan: Plan = {
    workspace: {
      name,
      layout,
      ...raw.host,
    },
    projects: [
      {
        name,
        dir,
        shell: shellOf(questions, target),
        answers,
      },
    ],
    steps,
  };

  return plan;
};
