import { hooksMerge } from '../../utils/hookUtils';
import {
  filledWith,
  jsonObjectOf,
  mergedTextOf,
  objectAt,
} from '../../utils/jsonUtils';

export const cursorHooksMerge = (world: string, tree: string, path: string): string => {
  const theirs = jsonObjectOf(world, path);
  const ours = jsonObjectOf(tree, path);
  const theirHooks = objectAt(theirs, 'hooks', path);
  const ourHooks = objectAt(ours, 'hooks', path);
  const merged = {
    ...filledWith(theirs, ours),
    hooks: hooksMerge(theirHooks, ourHooks, path),
  };

  return mergedTextOf(world, theirs, merged);
};
