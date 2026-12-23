import { partition } from 'es-toolkit';

import { type TreeWrite } from '../../../verify/constants';
import { type LintConfig, type WrittenChange } from '../../types';

// A creation where the project has no config, else one conflict per spelling that moves aside: one left before `.ts` in
// ESLint's order would be loaded in its place.
export const lintConfigRun = ({ path, content }: TreeWrite, found: readonly LintConfig[]): WrittenChange[] => {
  const [loaded] = found;

  if (loaded === undefined) {
    const created: WrittenChange[] = [{
      kind: 'create',
      path,
      content,
      needsApproval: false,
    }];

    return created;
  }

  const isPlanned = (config: LintConfig): boolean => {
    return config.path === path && config.text === content;
  };

  if (isPlanned(loaded)) {
    return [];
  }

  const stale = found
    .filter((config) => {
      return !isPlanned(config);
    });
  // The one at the planned path first: the write of any other would replace it before it moved.
  const [own, others] = partition(stale, (config) => {
    return config.path === path;
  });

  const ordered = [...own, ...others];

  return ordered
    .map((config) => {
      const conflict: WrittenChange = {
        kind: 'conflict',
        path,
        content,
        needsApproval: true,
        replaces: config.path,
      };

      return conflict;
    });
};
