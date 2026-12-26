import { constants } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  open,
  readdir,
  readFile,
  readlink,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { readIfPresent } from '../../utils/fsUtils';

import { projectFileWriter } from './projectFileWriter';

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();

  const fs = {
    ...actual,
    constants: { ...actual.constants },
  };
  return fs;
});

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();

  const fs = {
    ...actual,
    mkdir: vi.fn(actual.mkdir),
    open: vi.fn(actual.open),
  };
  return fs;
});

const LINK_REFUSAL = new Error('Refusing to write generated.txt: target is a symbolic link');

let cwd = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-project-file-');
  cwd = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(cwd, {
    recursive: true,
    force: true,
  });
});

describe('projectFileWriter', () => {
  it('closes every file it opens', async () => {
    const descriptors = await readdir('/dev/fd');
    const before = descriptors.length;
    const texts = [
      'one\n',
      'two\n',
      'three\n',
    ];

    for (const text of texts) {
      await projectFileWriter(cwd, 'file.txt', text);
    }

    const entries = await readdir('/dev/fd');
    expect(entries).toHaveLength(before);
  });

  it('creates parent directories and overwrites a regular file', async () => {
    await projectFileWriter(cwd, 'nested/file.txt', 'first, and longer\n');
    await projectFileWriter(cwd, 'nested/file.txt', 'second\n');

    const file = await readFile(join(cwd, 'nested/file.txt'), 'utf8');
    expect(file).toBe('second\n');
  });

  it('creates a file readable and writable by all, before the umask', async () => {
    const previous = process.umask(0);

    try {
      await projectFileWriter(cwd, 'file.txt', 'text\n');
    }
    finally {
      process.umask(previous);
    }

    const entry = await stat(join(cwd, 'file.txt'));
    const mode = entry.mode & 0o777;
    expect(mode).toBe(0o666);
  });

  it.each([
    ['live', '// external config\n'],
    ['dangling', null],
  ])('refuses an existing %s symbolic link without touching its destination', async (_case, original) => {
    const external = join(cwd, 'external.txt');
    const target = join(cwd, 'generated.txt');

    if (original !== null) {
      await writeFile(external, original, 'utf8');
    }

    await symlink(external, target);

    const writing = projectFileWriter(cwd, 'generated.txt', 'generated\n');

    await expect(writing)
      .rejects.toStrictEqual(LINK_REFUSAL);

    const actual = await readlink(target);
    expect(actual).toBe(external);
    const file = await readIfPresent(external);
    expect(file).toBe(original);
  });

  describe('on Windows, where open knows no O_NOFOLLOW', () => {
    const { O_NOFOLLOW } = constants;

    beforeEach(() => {
      Reflect.deleteProperty(constants, 'O_NOFOLLOW');
    });

    afterEach(() => {
      Object.assign(constants, { O_NOFOLLOW });
    });

    it('refuses a symbolic link without touching its destination', async () => {
      const external = join(cwd, 'external.txt');
      await writeFile(external, 'external\n', 'utf8');
      await symlink(external, join(cwd, 'generated.txt'));

      const writing = projectFileWriter(cwd, 'generated.txt', 'generated\n');

      await expect(writing)
        .rejects.toStrictEqual(LINK_REFUSAL);

      const file = await readIfPresent(external);
      expect(file).toBe('external\n');
    });

    it('creates and overwrites a regular file', async () => {
      await projectFileWriter(cwd, 'file.txt', 'one\n');
      await projectFileWriter(cwd, 'file.txt', 'two\n');

      const file = await readIfPresent(join(cwd, 'file.txt'));
      expect(file).toBe('two\n');
    });
  });

  it('refuses a symbolic link made between the check and the write', async () => {
    const external = join(cwd, 'external.txt');
    await writeFile(external, 'external\n', 'utf8');

    vi.mocked(open)
      .mockImplementationOnce(async (path, flags, mode) => {
        const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');

        await actual.symlink(external, join(cwd, 'generated.txt'));

        return await actual.open(path, flags, mode);
      });

    const writing = projectFileWriter(cwd, 'generated.txt', 'generated\n');

    await expect(writing)
      .rejects.toStrictEqual(LINK_REFUSAL);

    const file = await readIfPresent(external);
    expect(file).toBe('external\n');
  });

  it('refuses a symbolic-link parent without touching its destination', async () => {
    const external = join(cwd, 'external');

    await mkdir(external);
    await symlink(external, join(cwd, 'nested'));

    const writing = projectFileWriter(cwd, 'nested/generated.txt', 'generated\n');

    await expect(writing)
      .rejects.toThrow('Refusing to use nested/generated.txt: a parent directory is a symbolic link');

    const file = await readIfPresent(join(external, 'generated.txt'));
    expect(file).toBeNull();
  });

  it('walks again once the parents exist, so a link made meanwhile is refused', async () => {
    const external = join(cwd, 'external');

    vi.mocked(mkdir)
      .mockImplementationOnce(async (path, options) => {
        const actual = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises');

        await actual.mkdir(external);
        await actual.symlink(external, join(cwd, 'a'));

        return await actual.mkdir(path, options);
      });

    const writing = projectFileWriter(cwd, 'a/b/generated.txt', 'generated\n');

    await expect(writing)
      .rejects.toThrow('a parent directory is a symbolic link');

    const file = await readIfPresent(join(external, 'b', 'generated.txt'));
    expect(file).toBeNull();
  });

  it.each([
    ['an absolute path', (root: string) => {
      return join(root, 'outside.txt');
    }],
    ['a parent traversal', () => {
      return '../outside.txt';
    }],
  ])('refuses %s', async (_case, targetFor) => {
    const writing = projectFileWriter(cwd, targetFor(cwd), 'generated\n');

    await expect(writing)
      .rejects.toThrow('target must be a relative path inside the project');
  });

  it('surfaces a non-symbolic-link write failure unchanged', async () => {
    await mkdir(join(cwd, 'generated.txt'));

    const writing = projectFileWriter(cwd, 'generated.txt', 'generated\n');
    await expect(writing).rejects.toThrow(/EISDIR/);
  });
});
