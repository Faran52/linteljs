import { type AnswerKey, QUESTIONS } from '@config/vocabulary';

import { CONFIG_SCHEMA_URL, CURRENT_SCHEMA_VERSION } from './constants';

import type { ProjectConfig, WorkspaceAnswers } from '@config/types';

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
