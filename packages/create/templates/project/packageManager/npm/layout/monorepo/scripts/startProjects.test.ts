import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execPath } from 'node:process';

import {
  afterEach,
  beforeEach,
  expect,
  it,
} from 'vitest';

import { TEMPLATES_ROOT } from '../../../../../../../src/disk';

const ENTRY = join(TEMPLATES_ROOT, 'project/packageManager/npm/layout/monorepo/scripts/startProjects.ts');

const SERVER = 'console.log(\'up\'); setInterval(() => {}, 1000);';

let root = '';

const writeRoot = async (workspaces: string[]): Promise<void> => {
  const manifest = JSON.stringify({ workspaces });

  await writeFile(join(root, 'package.json'), manifest, 'utf8');
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-start-entry-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('ends well where no project has a dev script', async () => {
  await writeRoot([]);

  const child = spawn(execPath, [ENTRY], { cwd: root });
  await once(child, 'close');

  expect(child.exitCode).toBe(0);
});

it.each([
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
] satisfies [NodeJS.Signals, number][])('stops its projects on %s and exits %i', async (signal, expected) => {
  const project = join(root, 'apps/web');
  const manifest = JSON.stringify({
    name: 'web',
    scripts: { dev: 'node server.mjs' },
  });

  await writeRoot(['apps/*']);
  await mkdir(project, { recursive: true });
  await writeFile(join(project, 'package.json'), manifest, 'utf8');
  await writeFile(join(project, 'server.mjs'), SERVER, 'utf8');

  const child = spawn(execPath, [ENTRY], { cwd: root });

  child.stdout
    .on('data', (chunk: Buffer) => {
      if (chunk
        .toString()
        .includes('[web] up')) {
        child.kill(signal);
      }
    });

  await once(child, 'close');

  expect(child.exitCode).toBe(expected);
});
