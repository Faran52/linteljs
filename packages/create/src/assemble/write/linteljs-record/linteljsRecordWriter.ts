import { RUN_PREFIX } from '@config/constants';
import { type Host } from '@config/types';

import { unscopedName } from '@utils/nameUtils';

import { type Answered, type Question } from '@choices/read/manifest/manifestReader';

import { RECORD_HEADER, SYNC_COMMAND } from './constants';
import {
  answerRowsOf,
  gateRowsOf,
  nameDeclaration,
  type RecordRow,
  stackRowsOf,
} from './utils/recordUtils';

export interface LinteljsRecord {
  name: string;
  host: Host;
  framework: string | undefined;
  scripts: Readonly<Record<string, string>>;
  gates: readonly string[];
  questions: readonly Question[];
  answers: Answered;
  translated: boolean;
  versions: Readonly<Record<string, string>>;
}

const rowsOf = (rows: readonly RecordRow[]): string => {
  return rows
    .map(([left, right]) => {
      return `  {\n    ${left},\n    ${right},\n  },`;
    })
    .join('\n');
};

// A browser cannot read its machine's Node or package manager, so the starter pages read them from here.
export const linteljsRecordWriter = (record: LinteljsRecord): string => {
  const run = RUN_PREFIX[record.host.packageManager];
  const name = nameDeclaration(unscopedName(record.name));
  const gate = rowsOf(gateRowsOf(run, record.scripts, record.gates));
  const stack = rowsOf(stackRowsOf(record.framework, record.host, record.versions));
  const answers = rowsOf(answerRowsOf(record.questions, record.answers, record.translated));

  const source = [
    RECORD_HEADER,
    name,
    '',
    `export const CHECK = '${run} check';`,
    '',
    `export const SYNC = '${SYNC_COMMAND[record.host.packageManager]}';`,
    '',
    'export const GATE = [',
    gate,
    '] as const;',
    '',
    'export const STACK = [',
    stack,
    '] as const;',
    '',
    'export const ANSWERS = [',
    answers,
    '] as const;',
    '',
  ].join('\n');

  return source;
};
