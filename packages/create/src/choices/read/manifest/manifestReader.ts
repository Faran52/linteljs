import { join } from 'node:path';

import { parsedAs } from '@utils/objectUtils';

import {
  type AnswerKey,
  isAnswerKey,
  type JsonValue,
  type Requires,
} from '@answers';
import { isShare, type Share } from '@assemble/utils/shareUtils';
import {
  entryExists,
  readIfPresent,
  TEMPLATES_ROOT,
} from '@disk';

export interface Label {
  label: string;
  hint?: string;
}

export interface Value extends Label {
  requires?: Requires;
  excludes?: Requires;
}

export type Answered = Partial<Record<AnswerKey, string | string[]>>;

export interface Question {
  key: AnswerKey;
  flag: string;
  prompt: string;
  kind: 'choice' | 'multi';
  scope: 'project' | 'workspace';
  default: string | string[];
  // A multi whose prompt takes no empty pick; a flag or a record may still give one.
  required?: boolean;
  none?: Label;
  values: Record<string, Value>;
}

const isKind = (value: unknown): value is Question['kind'] => {
  return value === 'choice' || value === 'multi';
};

const isPrompted = (value: Share): boolean => {
  return isAnswerKey(value['key']) && typeof value['prompt'] === 'string';
};

const isQuestion = (value: unknown): value is Question => {
  return isShare(value)
    && isPrompted(value)
    && isKind(value['kind'])
    && isShare(value['values']);
};

// Every target value is the name of its shell folder, which the catalog reads.
const assertShells = async (questions: readonly Question[], root: string): Promise<void> => {
  const targets = questions
    .filter((question) => {
      return question.key === 'target';
    })
    .flatMap((question) => {
      return Object.keys(question.values);
    });
  const checks = targets
    .map(async (target) => {
      const found = await entryExists(join(root, 'shells', target));
      const check = { target, found };

      return check;
    });
  const checked = await Promise.all(checks);
  const missing = checked
    .find(({ found }) => {
      return !found;
    });

  if (missing !== undefined) {
    throw new Error(`target ${missing.target} has no folder under templates/shells/`);
  }
};

const isList = (value: unknown): value is JsonValue[] => {
  return Array.isArray(value);
};

// A question with no flag is recorded, never asked or offered.
const isAsked = (value: JsonValue): boolean => {
  return !isShare(value) || typeof value['flag'] === 'string';
};

const isManifest = (value: JsonValue[]): value is Question[] => {
  return value.every(isQuestion);
};

export const manifestReader = async (root = TEMPLATES_ROOT): Promise<Question[]> => {
  const path = join(root, 'common', 'questions.json');
  const text = await readIfPresent(path);
  const questions = parsedAs(text, isList)
    ?.filter(isAsked);

  if (questions === undefined || !isManifest(questions)) {
    throw new Error(`${path} is not a list of questions`);
  }

  await assertShells(questions, root);

  return questions;
};
