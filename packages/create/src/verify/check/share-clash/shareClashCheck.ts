import { isEqual } from 'es-toolkit';

import {
  isShare,
  type Share,
  shareMergeOf,
} from '@assemble/utils/shareUtils';

import {
  type Finding,
  type Tree,
  type TreeProject,
} from '../../constants';

interface Reset {
  path: string;
  detail: string;
}

const pathOf = (at: string, key: string): string => {
  return at === '' ? key : `${at}.${key}`;
};

// Every scalar the share sets again at the value already merged; lists are unioned, so none of them counts.
const resetsOf = (merged: Share, share: Share, at: string): Reset[] => {
  return Object.entries(share)
    .flatMap(([key, value]) => {
      const current = merged[key];
      const path = pathOf(at, key);

      if (isShare(current) && isShare(value)) {
        return resetsOf(current, value, path);
      }

      const reset = !Array.isArray(value) && isEqual(current, value);

      if (!reset) {
        const none: Reset[] = [];

        return none;
      }

      const resets: Reset[] = [{
        path,
        detail: `${path} is set to ${JSON.stringify(value)} again`,
      }];

      return resets;
    });
};

const scalarPathsOf = (share: Share, at: string): string[] => {
  return Object.entries(share)
    .flatMap(([key, value]) => {
      const path = pathOf(at, key);

      if (isShare(value)) {
        return scalarPathsOf(value, path);
      }

      const paths = Array.isArray(value) ? [] : [path];

      return paths;
    });
};

const ancestorsOf = (source: string): string[] => {
  const parts = source.split('/');

  return parts
    .slice(1)
    .map((_part, index) => {
      return parts
        .slice(0, index + 1)
        .join('/');
    });
};

/**
 * Folds one project's shares in order: a scalar or script set by a second folder is a finding at any value, though
 * mergedShare lets an equal one pass. An equal value set first by a folder that is not this one's ancestor passes
 * too, since neither folder can drop it.
 */
const clashesIn = ({ shares }: TreeProject): Finding[] => {
  const findings: Finding[] = [];
  const setters = new Map<string, string>();
  let merged: Share = {};

  for (const { source, share } of shares) {
    const step = shareMergeOf(merged, share);
    const ancestors = ancestorsOf(source);
    const resets = resetsOf(merged, share, '')
      .filter(({ path }) => {
        return ancestors
          .some((ancestor) => {
            return setters.get(path) === ancestor;
          });
      })
      .map(({ detail }) => {
        return detail;
      });
    const details = [...step.clashes, ...resets];
    merged = step.merged;

    for (const path of scalarPathsOf(share, '')) {
      if (!setters.has(path)) {
        setters.set(path, source);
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
