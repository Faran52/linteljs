import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Walks up to `templates/`: this module sits under `src/disk/` in the workspace and at `dist/` once published.
const templatesRootFrom = (dir: string): string => {
  const parent = dirname(dir);

  const templates = join(dir, 'templates');

  return existsSync(templates) || parent === dir ? templates : templatesRootFrom(parent);
};

const MODULE_DIRECTORY = dirname(fileURLToPath(import.meta.url));

export const TEMPLATES_ROOT = templatesRootFrom(MODULE_DIRECTORY);
