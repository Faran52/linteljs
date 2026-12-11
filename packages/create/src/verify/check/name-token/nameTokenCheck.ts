import {
  type Finding,
  type Tree,
} from '../../constants';

const NAME_TOKEN = 'linteljs-project-name';

export const nameTokenCheck = (tree: Tree): Finding[] => {
  return tree.writes
    .filter((write) => {
      return write.content.includes(NAME_TOKEN);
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
