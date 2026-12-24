import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// npm and Yarn hoist a project's tool to the workspace root. Not npx, which a project that names another manager in
// devEngines refuses.
export const toolIn = (dir: string, root: string, tool: string): string => {
  const path = resolve(dir, 'node_modules/.bin', tool);

  if (existsSync(path)) {
    return path;
  }

  if (resolve(dir) === resolve(root)) {
    throw new Error(`no ${tool} in node_modules/.bin from the project up to ${root}`);
  }

  const parent = dirname(dir);

  return toolIn(parent, root, tool);
};
