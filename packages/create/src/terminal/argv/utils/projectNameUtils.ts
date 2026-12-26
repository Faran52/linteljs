import { projectNameOf, unscopedName } from '@utils/nameUtils';

import { PROJECT_NAME_PATTERN } from '@answers/constants';

import {
  MAX_PROJECT_NAME_LENGTH,
  NPM_NAME_PATTERN,
  RESERVED_PROJECT_NAMES,
} from '../constants';

export const isValidProjectName = (name: string): boolean => {
  const directory = unscopedName(name);

  return name.length <= MAX_PROJECT_NAME_LENGTH
    && NPM_NAME_PATTERN.test(name)
    && !RESERVED_PROJECT_NAMES.has(directory);
};

// Its folder is named for it without the scope: kebab-case, and never the root package's name.
export const isWorkspaceProjectName = (name: string, workspaceName: string): boolean => {
  const folder = unscopedName(name);

  return isValidProjectName(name)
    && new RegExp(PROJECT_NAME_PATTERN).test(folder)
    && folder !== `${projectNameOf(workspaceName)}-workspace`;
};

// The name among `taken` that has the same folder name.
export const folderClashOf = (name: string, taken: readonly string[]): string | undefined => {
  const folder = unscopedName(name);

  return taken
    .find((other) => {
      return unscopedName(other) === folder;
    });
};
