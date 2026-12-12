import { type Selection, type TextReader } from '@assemble/build/tree/treeBuild';
import { type Catalog } from '@choices/read/catalog/catalogReader';
import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import {
  answeredAxesOf,
  combosOf,
  pinnedPassOf,
} from '@choices/utils/comboUtils';
import { coveringSubset } from '@e2e/matrix/utils/pairwiseUtils';

export const targetsOf = (questions: readonly Question[]): string[] => {
  return questions
    .filter(({ key }) => {
      return key === 'target';
    })
    .flatMap(({ values }) => {
      return Object.entries(values);
    })
    .filter(([, value]) => {
      return value.shell !== undefined;
    })
    .map(([target]) => {
      return target;
    });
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

// Two answer sets that pick the same folders for the same target build the same Tree.
export const selectionKeyOf = (selection: Selection): string => {
  const folders = [...selection.layers, ...selection.shell]
    .map(({ name }) => {
      return name;
    });
  const parts = [selection.target, ...folders];

  return parts.join('\n');
};

// A file shared by many selections is read once per run.
export const cachedReader = (read: TextReader): TextReader => {
  const reads = new Map<string, Promise<string | null>>();

  return async (path) => {
    const known = reads.get(path) ?? read(path);

    reads.set(path, known);

    return await known;
  };
};
