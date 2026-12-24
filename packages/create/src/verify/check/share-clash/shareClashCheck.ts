import {
  isShare,
  type Share,
  shareMergeOf,
  type ShareValue,
} from '@assemble/utils/shareUtils';

import {
  type Finding,
  type Tree,
  type TreeProject,
} from '../../constants';

interface Leaf {
  path: string;
  value: ShareValue;
}

interface Setter {
  source: string;
  value: ShareValue;
}

const leavesOf = (share: Share, at: string): Leaf[] => {
  return Object.entries(share)
    .flatMap(([key, value]) => {
      const path = at === '' ? key : `${at}.${key}`;
      const leaf: Leaf = {
        path,
        value,
      };

      const leaves = [leaf];

      return isShare(value) ? leavesOf(value, path) : leaves;
    });
};

/**
 * Folds one project's shares in order: a scalar or script set by a second folder is a finding at any value, though
 * mergedShare lets an equal one pass. An equal value set first by a folder that is not this one's ancestor passes
 * too, since neither folder can drop it.
 */
const clashesIn = ({ shares }: TreeProject): Finding[] => {
  const findings: Finding[] = [];
  const setters = new Map<string, Setter>();
  let merged: Share = {};

  for (const { source, share } of shares) {
    const step = shareMergeOf(merged, share);
    const leaves = leavesOf(share, '');
    const resets = leaves
      .filter(({ path, value }) => {
        const setter = setters.get(path);

        // Two lists are never one value: lists are unioned, so setting one again is no reset.
        return setter?.value === value && source.startsWith(`${setter.source}/`);
      })
      .map(({ path, value }) => {
        return `${path} is set to ${JSON.stringify(value)} again`;
      });
    const details = [...step.clashes, ...resets];
    merged = step.merged;

    for (const { path, value } of leaves) {
      if (!setters.has(path)) {
        setters.set(path, {
          source,
          value,
        });
      }
    }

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

export const shareClashCheck = (tree: Tree): Finding[] => {
  return tree.projects.flatMap(clashesIn);
};
