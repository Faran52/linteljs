import { type AnswerKey, unmetOf } from '@answers';
import { type CatalogOf } from '@choices/read/catalogs/catalogsReader';
import { type Question } from '@choices/read/manifest/manifestReader';
import { shellOffersOf, targetsOf } from '@choices/utils/shellUtils';

import { USAGE_WIDTH } from '../constants';

const CONJUNCTION = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const DISJUNCTION = new Intl.ListFormat('en-GB', { type: 'disjunction' });

const labelOf = ({ flag, kind }: Question): string => {
  const shape = kind === 'multi' ? 'list' : 'value';

  return `--${flag} <${shape}>`;
};

const widthOf = (labels: readonly string[]): number => {
  return Math.max(...labels
    .map((label) => {
      return label.length;
    }));
};

const isTargetKey = (key: AnswerKey): boolean => {
  return key === 'target';
};

const takersOf = (
  question: Question,
  questions: readonly Question[],
  catalogOf: CatalogOf,
): string[] => {
  return targetsOf(questions)
    .filter((target) => {
      const catalog = catalogOf(target);
      const { offered } = shellOffersOf(questions, catalog);
      const values = offered[question.key];

      // Asked of every shell, so no shell's offers name it.
      if (values === undefined) {
        return true;
      }

      return values
        .some((value) => {
          return value !== 'none' && unmetOf(question, value, { target }, isTargetKey) === undefined;
        });
    });
};

// Names whichever side is shorter: the targets that take the question, or those that do not.
const targetNoteOf = (takers: readonly string[], targets: readonly string[]): string => {
  const refusers = targets
    .filter((target) => {
      return !takers.includes(target);
    });

  if (refusers.length === 0) {
    return '';
  }

  return takers.length <= refusers.length
    ? ` (${CONJUNCTION.format(takers)} only)`
    : ` (not on ${DISJUNCTION.format(refusers)})`;
};

const wrapped = (text: string, room: number, indent: string): string => {
  const fitted = `.{1,${String(room)}}`;
  const breaks = new RegExp(`(?!${fitted}$)(${fitted}) `, 'gu');

  return text.replaceAll(breaks, `$1\n${indent}`);
};

export const answerUsage = (questions: readonly Question[], catalogOf: CatalogOf): string => {
  const width = widthOf(questions.map(labelOf));
  const targets = targetsOf(questions);

  return questions
    .map((question) => {
      const values = Object.keys(question.values)
        .join(', ');
      const scope = question.scope === 'workspace' ? ' (workspace)' : '';
      const takers = takersOf(question, questions, catalogOf);
      const note = targetNoteOf(takers, targets);
      const label = `  ${labelOf(question).padEnd(width)}  `;
      const indent = ' '.repeat(label.length);
      const text = wrapped(`${values}${scope}${note}`, USAGE_WIDTH - label.length, indent);

      return `${label}${text}`;
    })
    .join('\n');
};
