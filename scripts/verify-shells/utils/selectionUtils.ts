import { uniq, uniqBy } from 'es-toolkit';

import { type Selection } from '@assemble/build/tree/treeBuild';
import { type DiskPort } from '@assemble/read/drawer/drawerReader';
import { type Catalog } from '@choices/read/catalog/catalogReader';
import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import {
  answeredAxesOf,
  combosOf,
  pinnedPassOf,
} from '@choices/utils/comboUtils';

import { coveringSubset } from './pairwiseUtils';

export const targetsOf = (questions: readonly Question[]): string[] => {
  const targets = questions
    .filter(({ key }) => {
      return key === 'target';
    })
    .flatMap(({ values }) => {
      return Object.keys(values);
    });

  return uniq(targets);
};

// Locally the pairwise cover plus each pinned value alone; `every` takes each legal combo.
export const answerSetsOf = (
  questions: readonly Question[],
  catalog: Catalog,
  target: string,
  every: boolean,
): Answered[] => {
  const combos = combosOf(questions, catalog, target);

  if (every) {
    return combos;
  }

  const covering = coveringSubset(combos, (answered) => {
    return answeredAxesOf(questions, catalog, answered);
  });
  const pinned = pinnedPassOf(questions, catalog, target);

  const answerSets = [...covering, ...pinned];

  return answerSets;
};

// The first answer set of each layout, which the other managers are built from.
export const perLayoutOf = (answerSets: readonly Answered[]): Answered[] => {
  return uniqBy(answerSets, ({ layout }) => {
    return layout;
  });
};

// Two answer sets that pick the same folders for the same target, layout and manager build the same Tree.
export const selectionKeyOf = ({ host, projects }: Selection): string => {
  const picked = projects
    .flatMap(({
      target,
      layers,
      shell,
    }) => {
      const folders = [...layers, ...shell]
        .map(({ name }) => {
          return name;
        });
      const parts = [target, ...folders];

      return parts;
    });
  const key = [
    host.layout,
    host.packageManager,
    ...picked,
  ];

  return key.join('\n');
};

const cachedByPath = <T>(read: (path: string) => Promise<T>): ((path: string) => Promise<T>) => {
  const reads = new Map<string, Promise<T>>();

  return async (path) => {
    const known = reads.get(path) ?? read(path);

    reads.set(path, known);

    return await known;
  };
};

// A folder or file shared by many selections is listed or read once per run.
export const cachedDisk = (disk: DiskPort): DiskPort => {
  const cached: DiskPort = {
    directoriesIn: cachedByPath(disk.directoriesIn),
    filesUnder: cachedByPath(disk.filesUnder),
    readIfPresent: cachedByPath(disk.readIfPresent),
  };

  return cached;
};
