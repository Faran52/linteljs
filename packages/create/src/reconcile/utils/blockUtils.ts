import { BLOCK_BEGIN, BLOCK_END } from '@assemble/write/agents-md/constants';

export interface Block {
  start: number;
  end: number;
}

const BEGINS = new RegExp(`^${BLOCK_BEGIN}[ \\t]*$`, 'gmu');

const ENDS = new RegExp(`^${BLOCK_END}[ \\t]*$`, 'gmu');

// Null with neither marker. Anything but one pair in order is refused, since where the project's text starts would be
// a guess.
export const blockIn = (text: string, path: string): Block | null => {
  const [begin, ...otherBegins] = text.matchAll(BEGINS);
  const [end, ...otherEnds] = text.matchAll(ENDS);

  if (begin === undefined && end === undefined) {
    return null;
  }

  const repeated = otherBegins.length + otherEnds.length > 0;

  if (begin === undefined || end === undefined || begin.index > end.index || repeated) {
    throw new TypeError(`${path} must hold one ${BLOCK_BEGIN} line before one ${BLOCK_END} line`);
  }

  const block: Block = {
    start: begin.index,
    end: end.index + end[0].length,
  };

  return block;
};
