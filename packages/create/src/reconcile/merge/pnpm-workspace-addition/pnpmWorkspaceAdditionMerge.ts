import { fileFirst, pnpmWorkspaceUnion } from '../pnpm-workspace/pnpmWorkspaceMerge';

// Every catalog entry the workspace has stays, since its projects run on it; only the missing ones are added.
export const pnpmWorkspaceAdditionMerge = (world: string, tree: string, path: string): string => {
  return pnpmWorkspaceUnion(world, tree, path, fileFirst);
};
