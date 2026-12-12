import {
  isValueOf,
  keysOf,
} from '@utils/objectUtils';

import type {
  AnswerRecord,
  ChoiceRecord,
  MultiRecord,
  OptionalChoiceRecord,
  OptionalMultiRecord,
  TextRecord,
} from '../types';

export type JsonValue = null | boolean | number | string | object;

type ReadResult<R extends AnswerRecord>
  = R extends TextRecord ? string | undefined
    : R extends MultiRecord<infer V> ? V[]
    : R extends OptionalMultiRecord<infer V> ? V[] | undefined
    : R extends ChoiceRecord<infer V> ? V
    : R extends OptionalChoiceRecord<infer V> ? V | undefined
    : never;

export const isJsonArray = (value: JsonValue | undefined): value is JsonValue[] => {
  return Array.isArray(value);
};

export const unaskedValueOf = (record: AnswerRecord): JsonValue | undefined => {
  const isRequired = record.kind === 'choice' || record.kind === 'multi';

  return isRequired ? record.default : undefined;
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

export const readAnswer = <R extends AnswerRecord>(record: R, value: JsonValue | undefined): ReadResult<R> => {
  switch (record.kind) {
    case 'choice': {
      return choiceValue(value, record.key, record.values) as ReadResult<R>;
    }

    case 'optionalChoice': {
      return (value === undefined ? undefined : choiceValue(value, record.key, record.values)) as ReadResult<R>;
    }

    case 'multi': {
      return arrayOfChoices(value, record.key, record.values, record.minimum ?? 0) as ReadResult<R>;
    }

    case 'optionalMulti': {
      return (value === undefined
        ? undefined
        : arrayOfChoices(value, record.key, record.values, record.minimum ?? 0)) as ReadResult<R>;
    }

    case 'text': {
      return (value === undefined
        ? undefined
        : textValue(value, record.key, record.pattern)) as ReadResult<R>;
    }
  }
};
