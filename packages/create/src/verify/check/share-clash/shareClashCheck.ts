import {
  type Share,
  shareMergeOf,
} from '@assemble/utils/shareUtils';

import {
  type Finding,
  type Tree,
} from '../../constants';

// Folds the shares in order by mergedShare's rule, naming the folder whose share clashed.
export const shareClashCheck = (tree: Tree): Finding[] => {
  const findings: Finding[] = [];
  let merged: Share = {};

  for (const { source, share } of tree.shares) {
    const step = shareMergeOf(merged, share);
    merged = step.merged;

    for (const clash of step.clashes) {
      findings.push({
        check: 'share-clash',
        path: source,
        detail: clash,
      });
    }
  }

  return findings;
};
