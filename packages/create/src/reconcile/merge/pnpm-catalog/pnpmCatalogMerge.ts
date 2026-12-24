import { type RangeMove } from '../../types';
import { catalogLinesOf } from '../../utils/catalogUtils';
import { unquoted } from '../../utils/listUtils';

// Only the named ranges change, each in the quotes the file gives it.
export const pnpmCatalogMerge = (text: string, moves: readonly RangeMove[]): string => {
  const lines = text.split('\n');

  for (const {
    index,
    name,
    range,
    before,
    after,
  } of catalogLinesOf(text)) {
    const move = moves
      .find((candidate) => {
        return candidate.name === name;
      });

    if (move !== undefined) {
      const moved = range
        .replace(unquoted(range), () => {
          return move.to;
        });

      lines[index] = `${before}${moved}${after}`;
    }
  }

  return lines.join('\n');
};
