import { type AnswerKey, QUESTIONS } from '@config/vocabulary';

import { CONFIG_SCHEMA_URL, CURRENT_SCHEMA_VERSION } from './constants';
import {
  questionOf,
  readAnswer,
  unaskedValueOf,
} from './utils/readUtils';

import type {
  Answers,
  ProjectConfig,
  WorkspaceAnswers,
} from '@config/types';

export interface LinteljsConfig extends WorkspaceAnswers {
  $schema: typeof CONFIG_SCHEMA_URL;
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  projects: [ProjectConfig, ...ProjectConfig[]];
}

// The ask order, and the order a config's keys are written in.
export const ANSWER_KEYS: readonly AnswerKey[] = QUESTIONS
  .map(({ key }) => {
    return key;
  });

const defaultOf = <K extends AnswerKey>(key: K): Answers[K] => {
  const question = questionOf(key);
  const unasked = unaskedValueOf(question);

  return readAnswer(key, unasked);
};

export const DEFAULT_ANSWERS: Answers = {
  target: defaultOf('target'),
  browser: defaultOf('browser'),
  layout: defaultOf('layout'),
  testing: defaultOf('testing'),
  packageManager: defaultOf('packageManager'),
  libraries: defaultOf('libraries'),
  typeSafety: defaultOf('typeSafety'),
  agents: defaultOf('agents'),
  plugins: defaultOf('plugins'),
};
