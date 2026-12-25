import { type RangeMove } from '../../types';
import { catalogLinesOf, movedLineOf } from '../../utils/catalogUtils';

// Only the named ranges change, each in the quotes the file gives it.
export const pnpmCatalogMerge = (text: string, moves: readonly RangeMove[]): string => {
  const lines = text.split('\n');

  for (const line of catalogLinesOf(text)) {
    const move = moves
      .find((candidate) => {
        return candidate.name === line.name;
      });

    if (move !== undefined) {
      lines[line.index] = movedLineOf(line, move.to);
    }
  }

  return lines.join('\n');
};
