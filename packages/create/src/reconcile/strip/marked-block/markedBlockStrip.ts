import { blockIn } from '../../utils/blockUtils';

// The line ending of the block and the blank line set before it go with it. Every other byte stays.
export const markedBlockStrip = (world: string, path: string): string | null => {
  const block = blockIn(world, path);

  if (block === null) {
    return world;
  }

  const before = world
    .slice(0, block.start)
    .replace(/(\n)\r?\n$/u, '$1');
  const after = world
    .slice(block.end)
    .replace(/^\r?\n/u, '');
  const own = `${before}${after}`;

  return own.trim() === '' ? null : own;
};
