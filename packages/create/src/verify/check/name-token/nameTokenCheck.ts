import { textOf } from '@utils/contentUtils';

import {
  type Finding,
  NAME_TOKEN,
  type Tree,
} from '../../constants';

export const nameTokenCheck = (tree: Tree): Finding[] => {
  return tree.writes
    .filter((write) => {
      return textOf(write.content).includes(NAME_TOKEN);
    })
    .map((write) => {
      const finding: Finding = {
        check: 'name-token',
        path: write.path,
        detail: `still holds ${NAME_TOKEN}, from ${write.source}`,
      };

      return finding;
    });
};
