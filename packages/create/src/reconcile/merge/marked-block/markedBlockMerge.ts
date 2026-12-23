import { blockIn } from '../../utils/blockUtils';

// The Tree's text is the block alone. What stands outside the file's markers is never touched, its line endings kept.
export const markedBlockMerge = (world: string, tree: string, path: string): string => {
  const newline = world.includes('\r\n') ? '\r\n' : '\n';
  const block = tree
    .trimEnd()
    .replaceAll('\n', newline);
  const current = blockIn(world, path);

  if (current === null) {
    const separator = world.endsWith('\n') ? newline : `${newline}${newline}`;
    const own = world === '' ? '' : `${world}${separator}`;

    return `${own}${block}${newline}`;
  }

  const before = world.slice(0, current.start);
  const after = world.slice(current.end);

  return `${before}${block}${after}`;
};
