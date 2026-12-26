import { type AnswerKey, QUESTIONS } from '@config/vocabulary';

import {
  isJsonObject,
  isValueOf,
  keysOf,
} from '@utils/objectUtils';

import { OPTIONAL_ANSWERS } from '../constants';

import type { Answers } from '@config/types';
import type {
  QuestionData,
  Requires,
  ValueData,
  ValuesData,
} from '../types';

export type JsonValue = null | boolean | number | string | object;

type Field
  = 'default'
    | 'description'
    | 'excludes'
    | 'key'
    | 'kind'
    | 'label'
    | 'minimum'
    | 'none'
    | 'pattern'
    | 'requires'
    | 'values';

type Fields = Partial<Record<Field, unknown>>;

export const isJsonArray = (value: JsonValue | undefined): value is JsonValue[] => {
  return Array.isArray(value);
};

const isFields = (value: unknown): value is Fields => {
  return isJsonObject(value);
};

export const isAnswerKey = (key: unknown): key is AnswerKey => {
  return QUESTIONS
    .some((question) => {
      return question.key === key;
    });
};

const isStringList = (value: unknown): value is readonly string[] => {
  return Array.isArray(value) && value
    .every((item) => {
      return typeof item === 'string';
    });
};

// `requires` and `excludes` share one shape.
const isRequires = (value: unknown): value is Requires => {
  return isJsonObject(value) && Object.entries(value)
    .every(([key, wanted]) => {
      return isAnswerKey(key) && (typeof wanted === 'string' || isStringList(wanted));
    });
};

const fitsRequires = (value: unknown): value is Requires | undefined => {
  return value === undefined || isRequires(value);
};

const isValueData = (value: unknown): value is ValueData => {
  return isFields(value)
    && typeof value.label === 'string'
    && fitsRequires(value.requires)
    && fitsRequires(value.excludes);
};

const isValuesData = (value: unknown): value is ValuesData => {
  return isJsonObject(value) && Object.values(value)
    .every((data) => {
      return isValueData(data);
    });
};

const fitsChoice = (question: Fields): boolean => {
  return typeof question.default === 'string' && (question.none === undefined || isJsonObject(question.none));
};

const fitsMulti = (question: Fields): boolean => {
  return isStringList(question.default)
    && (question.minimum === undefined || typeof question.minimum === 'number');
};

const fitsKind = (question: Fields): boolean => {
  switch (question.kind) {
    case 'text': {
      return typeof question.pattern === 'string';
    }

    case 'choice': {
      return isValuesData(question.values) && fitsChoice(question);
    }

    case 'multi': {
      return isValuesData(question.values) && fitsMulti(question);
    }

    default: {
      return false;
    }
  }
};

const fitsDescription = (value: unknown): value is string | undefined => {
  return value === undefined || typeof value === 'string';
};

export const isQuestionData = (value: unknown): value is QuestionData => {
  return isFields(value)
    && isAnswerKey(value.key)
    && fitsDescription(value.description)
    && fitsKind(value);
};

export const isQuestionList = (value: unknown): value is readonly QuestionData[] => {
  return Array.isArray(value) && value
    .every((question) => {
      return isQuestionData(question);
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
  return isOptional(question.key) ? undefined : question.default;
};

export const refuseDuplicates = (values: readonly (string | undefined)[], field: string): void => {
  if (new Set(values).size !== values.length) {
    throw new Error(`${field} must not contain duplicate values`);
  }
};

const choiceValue = <V extends string>(
  value: JsonValue | undefined,
  key: string,
  values: Record<V, unknown>,
  none: readonly string[],
): V => {
  if (typeof value !== 'string' || !isValueOf(value, values)) {
    const taken = [...keysOf(values), ...none];
    const given = value === undefined ? '' : `, not ${JSON.stringify(value)}`;

    throw new Error(`${key} must be one of: ${taken.join(', ')}${given}`);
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
      return choiceValue(item, key, values, []);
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
      const none = question.none === undefined ? [] : ['none'];

      const isNone = none
        .some((name) => {
          return name === value;
        });

      if (isNone) {
        return undefined;
      }

      return choiceValue(value, question.key, question.values, none);
    }
  }
};

// The vocabulary checks each value against its question, which is what `Answers` narrows.
export const readAnswer = <K extends AnswerKey>(key: K, value: JsonValue | undefined): Answers[K] => {
  const question = questionOf(key);

  return readValue(question, value) as Answers[K];
};
