// The `bin`, `files` and `templates/` are only wrong once packed.
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execPath } from 'node:process';

import { run, unpackTarball } from '../../../../scripts/utils/processUtils.ts';
import { log } from '../../templates/project/scripts/utils/loggerUtils.ts';

const root = resolve(import.meta.dirname, '../..');
const smokeDir = join(root, '.smoke');

log('packing and extracting the tarball');

const pkgDir = unpackTarball(root, smokeDir);
const bin = join(pkgDir, 'dist', 'create-linteljs.mjs');

log('running the packed binary');

// `run` throws on a non-zero exit.
run(execPath, [bin, '--help'], smokeDir);

// Outside the workspace, so no parent package.json or lockfile is in reach.
const prefix = join(tmpdir(), 'linteljs-smoke-');
const projectsDir = mkdtempSync(prefix);

run(execPath, [
  bin,
  'app',
  '--yes',
  '--no-install',
  '--target',
  'typescript',
], projectsDir);

const isRecorded = existsSync(join(projectsDir, 'app', 'linteljs.config.json'));

assert.ok(isRecorded, 'the packed binary wrote no linteljs.config.json');

const scratchDirs = [smokeDir, projectsDir];

for (const dir of scratchDirs) {
  rmSync(dir, {
    recursive: true,
    force: true,
  });
}

log('packed artifact smoke test passed: --help and a typescript project with its linteljs.config.json');
