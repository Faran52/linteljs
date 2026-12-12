import {
  type ConfigEntry,
  DEFAULT_ANSWERS,
  parseLinteljsConfig,
  type ShellOffers,
  workspaceConfigOf,
} from '@answers';

import { type Answered } from '../../read/manifest/manifestReader';

import type { Answers } from '@config/types';

interface AnsweredProject {
  name: string;
  answers: Answered;
}

const entryOf = ({ name, answers }: AnsweredProject): ConfigEntry => {
  const flat = {
    ...DEFAULT_ANSWERS,
    ...answers,
  };

  const entry: ConfigEntry = [flat, name];

  return entry;
};

// Unasked keys sit at their defaults, and the text is read back once so a record the reader refuses is never written.
export const configRecord = (
  projects: readonly [AnsweredProject, ...AnsweredProject[]],
  offersOf: (target: Answers['target']) => ShellOffers,
): string => {
  const [first, ...rest] = projects;
  const config = workspaceConfigOf([entryOf(first), ...rest.map(entryOf)]);
  const text = `${JSON.stringify(config, null, 2)}\n`;

  parseLinteljsConfig(text, offersOf);

  return text;
};
