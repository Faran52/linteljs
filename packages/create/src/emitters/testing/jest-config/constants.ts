// jest-expo resolves the `react-native` condition, where immer and react-redux point at an ES module the preset
// does not un-ignore.
export const PRESET_IMPORT = "import expo from 'jest-expo/jest-preset.js';\n\n";

export const REDUX_ESM_ONLY = [
  'immer',
  'react-redux',
];

export const UNIGNORE_OPTION = String.raw`
  transformIgnorePatterns: [modules.replace(/\)\)$/u, ${'`${esmOnly}))`'}), ...ignored],`;
