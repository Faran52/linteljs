import { upperFirst } from 'es-toolkit';

import { type Host } from '@config/types';

import { MAX_LINE } from '@answers/constants';
import { type Answered, type Question } from '@choices/read/manifest/manifestReader';

import {
  FRAMEWORK_PACKAGES,
  NAME_PIECE,
  RUNS_WIDTH,
} from '../constants';

export type RecordRow = [string, string];

export const literal = (command: string): string => {
  const lines = command
    .split(' ')
    .reduce<string[]>((joined, word) => {
      const last = joined.at(-1);

      const withWord = last === undefined || last.length + word.length >= RUNS_WIDTH
        ? [...joined, word]
        : [...joined.slice(0, -1), `${last} ${word}`];

      return withWord;
    }, []);

  return lines
    .map((line, index) => {
      return index === lines.length - 1 ? `'${line}'` : `'${line} '`;
    })
    .join('\n      + ');
};

export const nameDeclaration = (name: string): string => {
  const line = `export const NAME = '${name}';`;

  if (line.length <= MAX_LINE) {
    return line;
  }

  const pieces = name.matchAll(NAME_PIECE);
  const quoted = Array
    .from(pieces, ([piece]) => {
      return `'${piece}'`;
    })
    .join('\n    + ');

  return `export const NAME\n  = ${quoted};`;
};

// In `check`'s order, skipping a gate the scripts lack, so the page cannot name a command the project does not run.
export const gateRowsOf = (
  run: string,
  scripts: Readonly<Record<string, string>>,
  gates: readonly string[],
): RecordRow[] => {
  return gates
    .flatMap((name) => {
      const runs = scripts[name];
      const rows: RecordRow[] = runs === undefined
        ? []
        : [[`command: '${run} ${name}'`, `runs: ${literal(runs)}`]];

      return rows;
    });
};

// The page states what was recorded, not a range to resolve.
const recordedOf = (versions: Readonly<Record<string, string>>, name: string): string => {
  const range = versions[name];

  if (range === undefined) {
    throw new Error(`${name} has no version`);
  }

  return range.replace(/^[\^~]/u, '');
};

export const stackRowsOf = (
  framework: string | undefined,
  host: Host,
  versions: Readonly<Record<string, string>>,
): RecordRow[] => {
  const frameworkRows: [string, string][] = framework === undefined
    ? []
    : [[framework, recordedOf(versions, FRAMEWORK_PACKAGES[framework] ?? framework)]];
  const rows: [string, string][] = [
    ['linteljs', recordedOf(versions, '@linteljs/eslint-config')],
    ...frameworkRows,
    ['typescript', recordedOf(versions, 'typescript')],
    ['node', host.nodeVersion],
    [host.packageManager, host.packageManagerVersion],
  ];

  return rows
    .map(([name, version]) => {
      const row: RecordRow = [`name: '${name}'`, `version: '${version}'`];

      return row;
    });
};

const printable = (value: string | string[] | undefined): string | undefined => {
  if (Array.isArray(value)) {
    return value.length === 0 ? undefined : value.join(', ');
  }

  return value;
};

// An i18n project's page translates the label, so it gets the locale key the shared locales hold for it.
const labelOf = (question: Question, translated: boolean): string => {
  return translated ? `answer${upperFirst(question.key)}` : question.prompt;
};

// In manifest order; the answers hold only what the target asked.
export const answerRowsOf = (
  questions: readonly Question[],
  answers: Answered,
  translated: boolean,
): RecordRow[] => {
  return questions
    .flatMap((question) => {
      const printed = printable(answers[question.key]);
      const rows: RecordRow[] = printed === undefined
        ? []
        : [[`label: '${labelOf(question, translated)}'`, `value: '${printed}'`]];

      return rows;
    });
};
