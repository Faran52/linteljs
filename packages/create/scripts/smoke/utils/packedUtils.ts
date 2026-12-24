import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { difference } from 'es-toolkit';

import { CLI_OPTIONS } from '@terminal/argv/constants.ts';

import { run } from '../../../../../scripts/utils/processUtils.ts';
import { LEFT_OUT } from '../constants.ts';

const packedIn = (dir: string): string[] => {
  // A glob's `*` skips dotfiles.
  return readdirSync(dir, {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => {
      return entry.isFile();
    })
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);

      return relative(dir, path);
    });
};

const shippedIn = (dir: string): string[] => {
  return run('git', ['ls-files', '-z'], dir)
    .split('\0')
    .filter((path) => {
      const isLeftOut = LEFT_OUT
        .some((pattern) => {
          return pattern.test(path);
        });

      return path !== '' && !isLeftOut;
    });
};

// npm drops some names whatever `files` says, a `.gitignore` or an `.npmrc` among them. Answers how many it packed.
export const assertPacked = (root: string, pkgDir: string): number => {
  const packed = packedIn(join(pkgDir, 'templates'));
  const shipped = shippedIn(join(root, 'templates'));
  const missing = difference(shipped, packed);
  const leaked = difference(packed, shipped);

  assert.deepEqual(missing, [], `templates the tarball lacks:\n  ${missing.join('\n  ')}`);
  assert.deepEqual(leaked, [], `packed, and not a template that ships:\n  ${leaked.join('\n  ')}`);

  return packed.length;
};

export const assertHelp = (help: string, pkgDir: string): void => {
  const text = readFileSync(join(pkgDir, 'templates/common/questions.json'), 'utf8');
  const answerFlags = [...text.matchAll(/"flag": "([\w-]+)"/gu)]
    .map(([, flag = '']) => {
      return flag;
    });
  const listed = new Set(help.match(/--[a-z][\w-]*/gu));
  const missing = [...Object.keys(CLI_OPTIONS), ...answerFlags]
    .filter((flag) => {
      return !listed.has(`--${flag}`);
    });

  assert.deepEqual(missing, [], `--help does not name: ${missing.join(', ')}`);
};
