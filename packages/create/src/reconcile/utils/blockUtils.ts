import { BLOCK_BEGIN, BLOCK_END } from '@assemble/write/agents-md/constants';

export interface Block {
  start: number;
  end: number;
}

const MARKERS = new RegExp(`^(?:${BLOCK_BEGIN}|${BLOCK_END})[ \\t]*$`, 'gmu');

const BLOCK = new RegExp(`^${BLOCK_BEGIN}[ \\t]*$[\\s\\S]*^${BLOCK_END}[ \\t]*$`, 'mu');

// Null with neither marker. Anything but one pair in order is refused, since where the project's text starts would be
// a guess.
export const blockIn = (text: string, path: string): Block | null => {
  const markers = text.match(MARKERS);

  if (markers === null) {
    return null;
  }

  const found = BLOCK.exec(text);

  if (found === null || markers.length > 2) {
    throw new TypeError(`${path} must hold one ${BLOCK_BEGIN} line before one ${BLOCK_END} line`);
  }

  const block: Block = {
    start: found.index,
    end: found.index + found[0].length,
  };

  return block;
};
