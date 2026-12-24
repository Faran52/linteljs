import { isJsonObject } from '@utils/objectUtils';

import {
  IDENTIFIER,
  INDENT,
  MAX_INLINE_MEMBERS,
  MAX_LINE,
  VOCABULARY_HEADER,
} from '../constants';

import { isJsonArray, type JsonValue } from './readUtils';

export interface VocabularyQuestion {
  key: string;
  type?: string;
  values?: object;
}

interface TypedQuestion {
  key: string;
  type: string;
  names: string[];
}

// A text question carries a pattern and no values, so it names no union.
const typedOf = ({
  key,
  type,
  values,
}: VocabularyQuestion): TypedQuestion[] => {
  if (values === undefined) {
    return [];
  }

  if (type === undefined) {
    throw new Error(`questions.json: ${key} has no string type`);
  }

  const typed: TypedQuestion[] = [{
    key,
    type,
    names: Object.keys(values),
  }];

  return typed;
};

const quoted = (text: string): string => {
  const escaped = text
    .replaceAll('\\', '\\\\')
    .replaceAll('\'', String.raw`\'`);

  return `'${escaped}'`;
};

// `max-len` reaches strings too, so a long one continues on `+` lines.
const stringOf = (text: string, depth: number, lead: number): string => {
  const indent = `${INDENT.repeat(depth + 1)}+ `;
  const chunks: string[] = [];
  let current = '';

  for (const word of text.split(/(?<= )/u)) {
    const start = chunks.length === 0 ? lead : indent.length;

    if (current !== '' && start + quoted(current + word).length >= MAX_LINE) {
      chunks.push(current);
      current = word;
    }
    else {
      current += word;
    }
  }

  chunks.push(current);

  return chunks
    .map(quoted)
    .join(`\n${indent}`);
};

const isRecord = (value: JsonValue): value is Record<string, JsonValue> => {
  return isJsonObject(value);
};

const isScalar = (value: JsonValue): value is Exclude<JsonValue, object> => {
  return !isJsonArray(value) && !isRecord(value);
};

// The `quote-props` preset is `consistent-as-needed`: one key that needs quotes quotes them all.
const keysFor = (value: Record<string, JsonValue>): [string, JsonValue][] => {
  const entries = Object.entries(value);
  const quotesAll = entries
    .some(([key]) => {
      return !IDENTIFIER.test(key);
    });

  return entries
    .map(([key, item]) => {
      const written = quotesAll ? quoted(key) : key;

      const member: [string, JsonValue] = [`${written}: `, item];

      return member;
    });
};

const literalOf = (value: JsonValue, depth: number, lead: number): string => {
  if (typeof value === 'string') {
    return stringOf(value, depth, lead);
  }

  if (!isJsonArray(value) && !isRecord(value)) {
    return JSON.stringify(value);
  }

  const isArray = isJsonArray(value);
  const members = isArray
    ? value
        .map((item) => {
          const member: [string, JsonValue] = ['', item];

          return member;
        })
    : keysFor(value);
  const inner = INDENT.repeat(depth + 1);
  const parts = members
    .map(([prefix, item]) => {
      const written = literalOf(item, depth + 1, inner.length + prefix.length);

      return `${prefix}${written}`;
    });
  const joined = parts.join(', ');
  const inline = isArray ? `[${joined}]` : `{ ${joined} }`;
  const isShort = members.length <= MAX_INLINE_MEMBERS && lead + inline.length < MAX_LINE;
  const isFlat = members
    .every(([, item]) => {
      return isScalar(item);
    });

  if (isShort && isFlat) {
    return inline;
  }

  const lines = parts
    .map((part) => {
      return `${inner}${part},\n`;
    })
    .join('');
  const outer = INDENT.repeat(depth);

  return isArray ? `[\n${lines}${outer}]` : `{\n${lines}${outer}}`;
};

const unionOf = ({ type, names }: Omit<TypedQuestion, 'key'>): string => {
  const members = names.map(quoted);
  const line = `export type ${type} = ${members.join(' | ')};`;

  if (line.length <= MAX_LINE) {
    return `${line}\n`;
  }

  return `export type ${type}\n  = ${members.join('\n    | ')};\n`;
};

const unionsOf = (questions: TypedQuestion[]): string[] => {
  const seen = new Map<string, TypedQuestion>();

  for (const question of questions) {
    const first = seen.get(question.type);

    if (first === undefined) {
      seen.set(question.type, question);
    }
    else if (first.names.join('|') !== question.names.join('|')) {
      const keys = `${first.key} and ${question.key}`;

      throw new Error(`questions.json: ${keys} share type ${question.type} with different values`);
    }
  }

  const typed = [...seen.values()];

  return typed.map(unionOf);
};

export const vocabularyFor = (questions: readonly VocabularyQuestion[]): string => {
  const unions = unionsOf(questions.flatMap(typedOf));
  const keys = unionOf({
    type: 'AnswerKey',
    names: questions
      .map(({ key }) => {
        return key;
      }),
  });
  const literal = literalOf(questions, 0, 0);

  return `${VOCABULARY_HEADER}\n${unions.join('\n')}\n${keys}\nexport const QUESTIONS = ${literal} as const;\n`;
};
