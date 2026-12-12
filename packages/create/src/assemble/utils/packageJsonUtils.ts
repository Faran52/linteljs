export const serializedPackageJson = (packageJson: object): string => {
  return `${JSON.stringify(packageJson, null, 2)}\n`;
};
