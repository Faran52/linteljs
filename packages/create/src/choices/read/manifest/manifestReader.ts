import { join } from 'node:path';

import {
  isJsonObject,
  isValueOf,
  parsedAs,
} from '@utils/objectUtils';

import {
  type AnswerKey,
  ANSWERS,
  type JsonValue,
} from '@answers';
import { readIfPresent, TEMPLATES_ROOT } from '@disk';

export interface Label {
  label: string;
  hint?: string;
}

export interface Value extends Label {
  // A literal, or `*` for any answer but none.
  requires?: Partial<Record<AnswerKey, string>>;
  // A target's folder under templates/shells/.
  shell?: string;
}

export type Answered = Partial<Record<AnswerKey, string | string[]>>;

export interface Question {
  key: AnswerKey;
  flag: string;
  prompt: string;
  kind: 'choice' | 'multi';
  scope: 'project' | 'workspace';
  default: string | string[];
  none?: Label;
  values: Record<string, Value>;
}

const isKind = (value: unknown): value is Question['kind'] => {
  return value === 'choice' || value === 'multi';
};

const namesAShell = (value: unknown): value is Pick<Required<Value>, 'shell'> => {
  return isJsonObject(value) && 'shell' in value && typeof value.shell === 'string';
};

const isQuestion = (value: unknown): value is Question => {
  if (!isJsonObject(value) || !('key' in value) || !('kind' in value) || !('values' in value)) {
    return false;
  }

  return typeof value.key === 'string' && isValueOf(value.key, ANSWERS) && isKind(value.kind)
    && isJsonObject(value.values);
};

// Every target value names its shell, which the catalog reads.
const assertShells = (questions: readonly Question[]): void => {
  const targets = questions
    .filter((question) => {
      return question.key === 'target';
    })
    .flatMap((question) => {
      return Object.entries(question.values);
    });

  for (const [name, value] of targets) {
    if (!namesAShell(value)) {
      throw new Error(`target ${name} names no shell`);
    }
  }
};

const isList = (value: unknown): value is JsonValue[] => {
  return Array.isArray(value);
};

// A question with no flag is recorded, never asked or offered.
const isAsked = (value: JsonValue): boolean => {
  return !isJsonObject(value) || ('flag' in value && typeof value.flag === 'string');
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

  assertShells(questions);

  return questions;
};
