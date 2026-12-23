import { type RangeMove } from '../../types';
import { catalogLinesOf } from '../../utils/catalogUtils';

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
      const quote = /^["']/u.exec(range)?.[0] ?? '';

      lines[index] = `${before}${quote}${move.to}${quote}${after}`;
    }
  }

  return lines.join('\n');
};
