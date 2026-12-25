import { type RangeMove } from '../../types';
import {
  catalogEntriesIn,
  type EntryMove,
  movedText,
} from '../../utils/catalogUtils';

// Only the named ranges change, each in the catalog the move names.
export const catalogMerge = (text: string, moves: readonly RangeMove[], path: string): string => {
  const found = catalogEntriesIn(text, path)
    .flatMap((entry) => {
      const move = moves
        .find(({ name, at }) => {
          return name === entry.name && at === entry.catalog;
        });
      const placed: EntryMove[] = move === undefined
        ? []
        : [{
            entry,
            to: move.to,
          }];

      return placed;
    });

  return movedText(text, found);
};
