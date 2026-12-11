import { missingFileCheck } from '../../check/missing-file/missingFileCheck';
import { nameTokenCheck } from '../../check/name-token/nameTokenCheck';
import { pathCollisionCheck } from '../../check/path-collision/pathCollisionCheck';
import { shareClashCheck } from '../../check/share-clash/shareClashCheck';
import { unresolvedImportCheck } from '../../check/unresolved-import/unresolvedImportCheck';
import {
  type Finding,
  type Tree,
} from '../../constants';

const CHECKS = [
  missingFileCheck,
  nameTokenCheck,
  pathCollisionCheck,
  shareClashCheck,
  unresolvedImportCheck,
];

export const checksRun = (tree: Tree): Finding[] => {
  return CHECKS
    .flatMap((check) => {
      return check(tree);
    });
};
