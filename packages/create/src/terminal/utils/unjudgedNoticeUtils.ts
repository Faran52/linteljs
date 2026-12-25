// Once for the run, whose TypeScript 6 then hides from the next one that nobody checked them.
export const unjudgedNoticesOf = (configs: readonly string[]): string[] => {
  if (configs.length === 0) {
    return [];
  }

  const notices = [
    'Nothing says which TypeScript this project was on: the range it lists names no version, and node_modules'
    + ` has none. TypeScript 6 changed defaults that may matter to ${configs.join(', ')}, which this run could `
    + 'not check for them. Undo this run, install the current dependencies and run it again, or check against '
    + 'the TypeScript 6 release notes.',
  ];

  return notices;
};
