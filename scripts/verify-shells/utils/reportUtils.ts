import { groupBy, sumBy } from 'es-toolkit';

import { type Finding } from '../../../packages/create/src/verify/constants.ts';
import {
  EXAMPLES,
  type Gap,
  SHOWN_DETAILS,
} from '../constants.ts';

const gapKeyOf = ({
  check,
  path,
  detail,
}: Finding): string => {
  return JSON.stringify([
    check,
    path,
    detail,
  ]);
};

// Counts each distinct finding once per selection, so no selection's findings are held.
export const gapsAdd = (gaps: Map<string, Gap>, folders: readonly string[], findings: readonly Finding[]): void => {
  const entries = findings
    .map((finding) => {
      const entry: [string, Finding] = [gapKeyOf(finding), finding];

      return entry;
    });
  const distinct = new Map(entries);

  for (const [key, finding] of distinct) {
    const gap = gaps.get(key);

    if (gap === undefined) {
      gaps.set(key, {
        ...finding,
        selections: 1,
        examples: [[...folders]],
      });
    }
    else {
      gap.selections += 1;

      if (gap.examples.length < EXAMPLES) {
        gap.examples.push([...folders]);
      }
    }
  }
};

export const occurrencesOf = (gaps: readonly Gap[]): number => {
  return sumBy(gaps, ({ selections }) => {
    return selections;
  });
};

export const summaryOf = (gaps: readonly Gap[]): string[] => {
  const byCheck = groupBy(gaps, ({ check }) => {
    return check;
  });

  return Object.entries(byCheck)
    .flatMap(([check, found]) => {
      const details = found
        .slice(0, SHOWN_DETAILS)
        .map(({
          path,
          detail,
          selections,
        }) => {
          return `    ${path}: ${detail} (${String(selections)} selections)`;
        });

      const occurrences = occurrencesOf(found);
      const counts = `${String(found.length)} distinct, ${String(occurrences)} occurrences`;
      const lines = [`  ${check}: ${counts}`, ...details];

      return lines;
    });
};

// Report-only while blocking is off: findings then fail nothing.
export const failsOn = (blocking: boolean, gaps: readonly Gap[]): boolean => {
  return blocking && gaps.length > 0;
};
