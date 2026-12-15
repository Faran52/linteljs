import { BLOCK_BEGIN, BLOCK_END } from '@assemble/write/agents-md/constants';

const BEGINS = new RegExp(`^${BLOCK_BEGIN}[ \\t]*$`, 'gmu');

const ENDS = new RegExp(`^${BLOCK_END}[ \\t]*$`, 'gmu');

// The Tree's text is the block alone. What stands outside the file's markers is never touched, its line endings kept.
export const markedBlockMerge = (world: string, tree: string): string => {
  const newline = world.includes('\r\n') ? '\r\n' : '\n';
  const block = tree
    .trimEnd()
    .replaceAll('\n', newline);
  const [begin, ...otherBegins] = world.matchAll(BEGINS);
  const [end, ...otherEnds] = world.matchAll(ENDS);

  if (begin === undefined && end === undefined) {
    const separator = world.endsWith('\n') ? newline : `${newline}${newline}`;
    const own = world === '' ? '' : `${world}${separator}`;

    return `${own}${block}${newline}`;
  }

  const repeated = otherBegins.length + otherEnds.length > 0;

  if (begin === undefined || end === undefined || begin.index > end.index || repeated) {
    throw new TypeError(`AGENTS.md must hold one ${BLOCK_BEGIN} line before one ${BLOCK_END} line`);
  }

  const before = world.slice(0, begin.index);
  const after = world.slice(end.index + end[0].length);

  return `${before}${block}${after}`;
};
