import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, parse } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { safeProjectPath, TEMPLATES_ROOT } from './pathUtils';

const SKILL = 'project/plugins/linteljs/skills/linteljs/SKILL.md';

describe('TEMPLATES_ROOT', () => {
  it('points at the assets directory the shipped files actually live in', async () => {
    const skill = await readFile(join(TEMPLATES_ROOT, SKILL), 'utf8');

    expect(skill).toContain('name: linteljs');
  });

  it('stops at the filesystem root when no templates directory sits above it', async () => {
    vi.resetModules();

    vi.doMock('node:fs', async (importOriginal) => {
      const actual = await importOriginal<typeof import('node:fs')>();
      const fs = {
        ...actual,
        existsSync: () => {
          return false;
        },
      };
      return fs;
    });

    const { TEMPLATES_ROOT: root } = await import('./pathUtils');

    vi.doUnmock('node:fs');

    expect(root).toBe(join(parse(root).root, 'templates'));
  });
});

describe('safeProjectPath', () => {
  let cwd = '';

  beforeEach(async () => {
    const prefix = join(tmpdir(), 'linteljs-path-');
    cwd = await mkdtemp(prefix);
  });

  afterEach(async () => {
    await rm(cwd, {
      recursive: true,
      force: true,
    });
  });

  it('resolves a relative target against the project root', async () => {
    const actual = await safeProjectPath(cwd, 'src/main.tsx');
    expect(actual).toBe(join(cwd, 'src', 'main.tsx'));
  });

  it('resolves a target under a parent directory that already exists', async () => {
    await mkdir(join(cwd, 'src', 'app'), { recursive: true });

    const actual = await safeProjectPath(cwd, 'src/app/main.tsx');
    expect(actual).toBe(join(cwd, 'src', 'app', 'main.tsx'));
  });

  it('resolves a target at the root of a project that is itself a symbolic link', async () => {
    await mkdir(join(cwd, 'real'));
    await symlink(join(cwd, 'real'), join(cwd, 'linked'));

    const actual = await safeProjectPath(join(cwd, 'linked'), 'package.json');
    expect(actual).toBe(join(cwd, 'linked', 'package.json'));
  });

  it('refuses an absolute target', async () => {
    const promise = safeProjectPath(cwd, join(cwd, 'src/main.tsx'));
    await expect(promise).rejects.toThrow('Refusing to use');
  });

  it.each([
    '..',
    '../x',
    '',
    '.',
  ])('refuses %j, which is not inside the project', async (target) => {
    const promise = safeProjectPath(cwd, target);
    const message = `Refusing to use ${target}: target must be a relative path inside the project`;
    await expect(promise).rejects.toThrow(message);
  });

  it('refuses a target reached through a symbolic link', async () => {
    await mkdir(join(cwd, 'real'));
    await symlink(join(cwd, 'real'), join(cwd, 'linked'));

    const promise = safeProjectPath(cwd, 'linked/a.txt');
    await expect(promise).rejects.toThrow('Refusing to use linked/a.txt: a parent directory is a symbolic link');
  });

  it('refuses a symbolic link deeper than the first parent', async () => {
    await mkdir(join(cwd, 'src', 'real'), { recursive: true });
    await symlink(join(cwd, 'src', 'real'), join(cwd, 'src', 'linked'));

    const promise = safeProjectPath(cwd, 'src/linked/a.txt');
    await expect(promise).rejects.toThrow('a parent directory is a symbolic link');
  });

  it('stops at the first missing parent', async () => {
    const actual = await safeProjectPath(cwd, 'missing/real/a.txt');
    expect(actual).toBe(join(cwd, 'missing', 'real', 'a.txt'));
  });

  it('rethrows a failure that is not absence', async () => {
    await writeFile(join(cwd, 'file.txt'), 'text\n', 'utf8');

    const promise = safeProjectPath(cwd, 'file.txt/below/a.txt');
    await expect(promise).rejects.toThrow(/ENOTDIR/);
  });
});
