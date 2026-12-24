import type { Answers } from '@config/types';
import type { AnswerKey } from '@config/vocabulary';

// A literal, a list any one of which will do, or `*` for any answer but none.
export type Requires = Partial<Record<AnswerKey, string | readonly string[]>>;

export interface ValueData {
  label: string;
  requires?: Requires;
  // The value is not offered beside any one of these answers.
  excludes?: Requires;
}

export type ValuesData = Readonly<Record<string, ValueData>>;

interface QuestionBase {
  key: AnswerKey;
  description?: string;
}

interface ChoiceQuestion extends QuestionBase {
  kind: 'choice';
  values: ValuesData;
  default: string;
  none?: object;
}

interface MultiQuestion extends QuestionBase {
  kind: 'multi';
  values: ValuesData;
  default: readonly string[];
  minimum?: number;
}

interface TextQuestion extends QuestionBase {
  kind: 'text';
  pattern: string;
  default?: never;
}

export type QuestionData = ChoiceQuestion | MultiQuestion | TextQuestion;

export type OptionalKey = {
  [K in keyof Answers]-?: Pick<Answers, K> extends Required<Pick<Answers, K>> ? never : K;
}[keyof Answers];

// What a target's shell offers per answer, read from its catalog by the caller, since this ring cannot reach it.
export interface ShellOffers {
  // An empty list is an answer the shell does not ask; a key absent goes unchecked.
  offered: Partial<Record<AnswerKey, readonly string[]>>;
  defaults: Partial<Record<AnswerKey, string | readonly string[]>>;
  // The answers a record for the shell must carry.
  required: readonly AnswerKey[];
}
