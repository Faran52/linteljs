// The root's own lines name no directory.
export const prefixOf = (dir: string): string => {
  return dir === '.' ? '' : `${dir}: `;
};
