import { isString } from 'es-toolkit';

import { type Share } from '@assemble/utils/shareUtils';

import { hooksMerge } from '../../utils/hookUtils';
import {
  jsonObjectOf,
  mergedTextOf,
  objectAt,
} from '../../utils/jsonUtils';

// Gemini CLI takes one name or a list.
const namesOf = ({ fileName }: Share): string[] => {
  const listed = [fileName].flat();

  return listed
    .filter(isString);
};

const contextOf = (theirs: Share, ours: Share): Share => {
  const names = namesOf(theirs);
  const missing = namesOf(ours)
    .filter((name) => {
      return !names.includes(name);
    });

  const context: Share = {
    ...theirs,
    fileName: [...names, ...missing],
  };

  return context;
};

// Adds the context files the project does not name yet, and brings our hooks up to date.
export const geminiSettingsMerge = (world: string, tree: string, path: string): string => {
  const theirs = jsonObjectOf(world, path);
  const ours = jsonObjectOf(tree, path);
  const theirContext = objectAt(theirs, 'context', path);
  const ourContext = objectAt(ours, 'context', path);
  const theirHooks = objectAt(theirs, 'hooks', path);
  const ourHooks = objectAt(ours, 'hooks', path);
  const merged = {
    ...theirs,
    context: contextOf(theirContext, ourContext),
    hooks: hooksMerge(theirHooks, ourHooks, path),
  };

  return mergedTextOf(world, theirs, merged);
};
