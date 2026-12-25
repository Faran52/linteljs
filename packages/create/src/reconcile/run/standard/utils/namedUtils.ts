import { stringsOf } from '@assemble/utils/shareUtils';
import { picksOf } from '@assemble/write/utils/ruleGroupUtils';
import { type Answered } from '@choices/read/manifest/manifestReader';

import { type Tree } from '../../../../verify/constants';
import { NAMED_ANSWERS } from '../constants';

// The first folder of an answer on the way to a source, as `data/tanstack-query`.
const folderOf = (source: string): string => {
  const segments = source.split('/');
  const start = segments
    .findIndex((segment) => {
      return NAMED_ANSWERS
        .some((key) => {
          return key === segment;
        });
    });

  return segments
    .slice(start, start + 2)
    .join('/');
};

// What the folders of the answers a user gave declare.
export const namedPackagesOf = ({ projects }: Tree, named: Answered): string[] => {
  const folders = NAMED_ANSWERS
    .flatMap((key) => {
      return picksOf(named, key)
        .map((value) => {
          return `${key}/${value}`;
        });
    });

  return projects
    .flatMap(({ shares }) => {
      return shares;
    })
    .filter(({ source }) => {
      const folder = folderOf(source);

      return folders.includes(folder);
    })
    .flatMap(({ share }) => {
      const packages = [...stringsOf(share, 'dependencies'), ...stringsOf(share, 'devDependencies')];

      return packages;
    });
};
