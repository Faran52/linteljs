import { groupBy } from 'es-toolkit';

import { type Finding } from '../../../packages/create/src/verify/constants.ts';
import { SHOWN_DETAILS } from '../constants.ts';

export const summaryOf = (findings: readonly Finding[]): string[] => {
  const byCheck = groupBy(findings, ({ check }) => {
    return check;
  });

  return Object.entries(byCheck)
    .flatMap(([check, found]) => {
      const details = found
        .slice(0, SHOWN_DETAILS)
        .map(({ path, detail }) => {
          return `    ${path}: ${detail}`;
        });

      const lines = [`  ${check}: ${String(found.length)}`, ...details];

      return lines;
    });
};

// Report-only while blocking is off: findings then fail nothing.
export const failsOn = (blocking: boolean, findings: readonly Finding[]): boolean => {
  return blocking && findings.length > 0;
};
