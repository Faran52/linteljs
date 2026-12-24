import { stringsOf } from '@assemble/utils/shareUtils';
import { picksOf } from '@assemble/write/utils/ruleGroupUtils';
import { type Answered } from '@choices/read/manifest/manifestReader';

import { type Tree } from '../../../../verify/constants';
import { NAMED_ANSWERS } from '../constants';

// What the folders of the answers a user gave declare. A folder under two answers goes by the first.
export const namedPackagesOf = ({ projects }: Tree, named: Answered): string[] => {
  const folders = NAMED_ANSWERS
    .flatMap((key) => {
      return picksOf(named, key)
        .map((value) => {
          return `${key}/${value}`;
        });
    });
  const pattern = new RegExp(`/(?:${NAMED_ANSWERS.join('|')})/[^/]+`, 'u');

  return projects
    .flatMap(({ shares }) => {
      return shares;
    })
    .filter(({ source }) => {
      const folder = pattern
        .exec(source)?.[0]
        .slice(1);

      return folders
        .some((named) => {
          return named === folder;
        });
    })
    .flatMap(({ share }) => {
      const packages = [...stringsOf(share, 'dependencies'), ...stringsOf(share, 'devDependencies')];

      return packages;
    });
};
