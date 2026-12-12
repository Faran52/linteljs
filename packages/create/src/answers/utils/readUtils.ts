import { type AnswerKey, QUESTIONS } from '@config/vocabulary';

import {
  isValueOf,
  keysOf,
} from '@utils/objectUtils';

import { OPTIONAL_ANSWERS } from '../constants';

import type { Answers } from '@config/types';
import type { QuestionData } from '../types';

export type JsonValue = null | boolean | number | string | object;

export const isJsonArray = (value: JsonValue | undefined): value is JsonValue[] => {
  return Array.isArray(value);
};

export const isAnswerKey = (key: string): key is AnswerKey => {
  return QUESTIONS
    .some((question) => {
      return question.key === key;
    });
};

export const questionOf = (key: string): QuestionData => {
  const question: QuestionData | undefined = QUESTIONS
    .find((candidate) => {
      return candidate.key === key;
    });

  if (question === undefined) {
    throw new Error(`${key} is not an answer`);
  }

  return question;
};

export const isOptional = (key: AnswerKey): boolean => {
  return Object.hasOwn(OPTIONAL_ANSWERS, key);
};

export const unaskedValueOf = (question: QuestionData): JsonValue | undefined => {
  if (question.kind === 'text' || isOptional(question.key)) {
    return undefined;
  }

  return question.default;
};

export const refuseDuplicates = (values: string[], field: string): void => {
  if (new Set(values).size !== values.length) {
    throw new Error(`${field} must not contain duplicate values`);
  }
};

const choiceValue = <V extends string>(
  value: JsonValue | undefined,
  key: string,
  values: Record<V, unknown>,
): V => {
  if (typeof value !== 'string' || !isValueOf(value, values)) {
    throw new Error(`${key} must be one of: ${keysOf(values).join(', ')}`);
  }

  return value;
};

const arrayOfChoices = <V extends string>(
  value: JsonValue | undefined,
  key: string,
  values: Record<V, unknown>,
  minimum: number,
): V[] => {
  if (!isJsonArray(value)) {
    throw new Error(`${key} must be an array`);
  }

  const choices = value
    .map((item) => {
      return choiceValue(item, key, values);
    });

  if (choices.length < minimum) {
    throw new Error(`${key} must contain at least ${String(minimum)} value`);
  }

  refuseDuplicates(choices, key);

  return choices;
};

const textValue = (value: JsonValue | undefined, key: string, pattern: string): string => {
  if (typeof value !== 'string') {
    throw new Error(`${key} must be a string`);
  }

  if (!new RegExp(pattern, 'u').test(value)) {
    throw new Error(`${key} must match ${pattern}`);
  }

  return value;
};

export const readValue = (question: QuestionData, value: JsonValue | undefined): string | string[] | undefined => {
  if (value === undefined && isOptional(question.key)) {
    return undefined;
  }

  switch (question.kind) {
    case 'text': {
      return textValue(value, question.key, question.pattern);
    }

    case 'multi': {
      return arrayOfChoices(value, question.key, question.values, question.minimum ?? 0);
    }

    case 'choice': {
      if (value === 'none' && question.none !== undefined) {
        return undefined;
      }

      return choiceValue(value, question.key, question.values);
    }
  }
};

// The vocabulary checks each value against its question, which is what `Answers` narrows.
export const readAnswer = <K extends AnswerKey>(key: K, value: JsonValue | undefined): Answers[K] => {
  const question = questionOf(key);

  return readValue(question, value) as Answers[K];
};
