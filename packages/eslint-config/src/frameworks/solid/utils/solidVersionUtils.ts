import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

interface SolidManifest {
  version: string;
}

const manifestPath = (root: string): string | undefined => {
  const host = join(resolve(root), 'package.json');

  try {
    return createRequire(host).resolve('solid-js/package.json');
  }
  catch {
    return undefined;
  }
};

// Whether `root` has Solid 1 installed; an install that cannot be read counts as the current major.
export const isSolidOne = (root: string | undefined): boolean => {
  const path = root === undefined ? undefined : manifestPath(root);

  if (path === undefined) {
    return false;
  }

  const text = readFileSync(path, 'utf8');
  const { version } = JSON.parse(text) as SolidManifest;

  return version.startsWith('1.');
};
