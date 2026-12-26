import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

interface SolidManifest {
  version: string;
}

const manifestPath = (root: string): string | null => {
  const host = join(resolve(root), 'package.json');

  try {
    return createRequire(host).resolve('solid-js/package.json');
  }
  catch {
    return null;
  }
};

// Whether `root` has Solid 1 installed; an install that cannot be read counts as the current major.
export const isSolidOne = (root: string | undefined): boolean => {
  const path = root === undefined ? null : manifestPath(root);

  if (path === null) {
    return false;
  }

  const text = String(readFileSync(path));
  const { version } = JSON.parse(text) as SolidManifest;

  return version.startsWith('1.');
};
