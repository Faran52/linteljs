const linesOf = (text: string): string[] => {
  return text === ''
    ? []
    : text
        .replace(/\n$/u, '')
        .split('\n');
};

// The file's own lines stay as they are; the Tree only adds the lines it lacks.
export const gitignoreMerge = (world: string, tree: string): string => {
  const kept = linesOf(world);
  const present = new Set(kept);
  const added = linesOf(tree)
    .filter((line) => {
      return line !== '' && !present.has(line);
    });

  const text = [...kept, ...added].join('\n');

  return `${text}\n`;
};
