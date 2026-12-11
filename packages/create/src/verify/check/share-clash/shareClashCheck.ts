import { isEqual } from 'es-toolkit';

import {
  isShare,
  type Share,
  shareMergeOf,
} from '@assemble/utils/shareUtils';

import {
  type Finding,
  type Tree,
} from '../../constants';

// Every scalar the share sets again at the value already merged; lists are unioned, so none of them counts.
const resetsOf = (merged: Share, share: Share, at: string): string[] => {
  return Object.entries(share)
    .flatMap(([key, value]) => {
      const current = merged[key];
      const path = at === '' ? key : `${at}.${key}`;

      if (isShare(current) && isShare(value)) {
        return resetsOf(current, value, path);
      }

      const reset = !Array.isArray(value) && isEqual(current, value);

      if (!reset) {
        const none: string[] = [];

        return none;
      }

      const details = [`${path} is set to ${JSON.stringify(value)} again`];

      return details;
    });
};

// Folds the shares in order: a scalar or script set by a second folder is a finding at any value, though
// mergedShare lets an equal one pass.
export const shareClashCheck = (tree: Tree): Finding[] => {
  const findings: Finding[] = [];
  let merged: Share = {};

  for (const { source, share } of tree.shares) {
    const step = shareMergeOf(merged, share);
    const details = [...step.clashes, ...resetsOf(merged, share, '')];
    merged = step.merged;

    for (const detail of details) {
      findings.push({
        check: 'share-clash',
        path: source,
        detail,
      });
    }
  }

  return findings;
};
