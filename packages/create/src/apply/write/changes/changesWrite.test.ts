import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { byName } from '@mocks/byName';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { type Change, type WrittenChange } from '@reconcile/types';

import { changesWrite } from './changesWrite';

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-changes-write-');
  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

const changeOf = (kind: WrittenChange['kind'], path: string, content: string): Change => {
  const change: Change = {
    kind,
    path,
    content,
    needsApproval: kind === 'conflict',
  };
  return change;
};

const textAt = async (path: string): Promise<string> => {
  return await readFile(join(root, path), 'utf8');
};

const modeAt = async (path: string): Promise<number> => {
  const entry = await stat(join(root, path));

  return entry.mode & 0o777;
};

const approveAll = (): boolean => {
  return true;
};

const declineAll = (): boolean => {
  return false;
};

describe('changesWrite', () => {
  it('creates a file and its parent directories unasked', async () => {
    const approved = vi.fn(declineAll);
    const changes = [changeOf('create', 'src/deep/a.ts', 'a\n')];

    await changesWrite(changes, root, approved, vi.fn());

    const text = await textAt('src/deep/a.ts');
    expect(text).toBe('a\n');
    expect(approved).not.toHaveBeenCalled();
  });

  it('updates a file unasked', async () => {
    await writeFile(join(root, 'a.ts'), 'old\n');
    const approved = vi.fn(declineAll);
    const changes = [changeOf('update', 'a.ts', 'new\n')];

    await changesWrite(changes, root, approved, vi.fn());

    const text = await textAt('a.ts');
    expect(text).toBe('new\n');
    expect(approved).not.toHaveBeenCalled();
  });

  it('backs up an approved conflict before writing it', async () => {
    await writeFile(join(root, 'a.ts'), 'mine\n');
    const approved = vi.fn(approveAll);
    const onNotice = vi.fn();
    const changes = [changeOf('conflict', 'a.ts', 'theirs\n')];

    await changesWrite(changes, root, approved, onNotice);

    const text = await textAt('a.ts');
    const backup = await textAt('a.ts.bak');
    expect(text).toBe('theirs\n');
    expect(backup).toBe('mine\n');
    expect(approved).toHaveBeenCalledWith('a.ts');
    expect(onNotice).not.toHaveBeenCalled();
  });

  it('backs up beside an earlier backup, never over it', async () => {
    await writeFile(join(root, 'a.ts'), 'mine\n');
    await writeFile(join(root, 'a.ts.bak'), 'older\n');
    const changes = [changeOf('conflict', 'a.ts', 'theirs\n')];

    await changesWrite(changes, root, approveAll, vi.fn());

    const older = await textAt('a.ts.bak');
    const backup = await textAt('a.ts.bak.1');
    expect(older).toBe('older\n');
    expect(backup).toBe('mine\n');
  });

  it('backs up the file a conflict replaces, where that is another', async () => {
    await writeFile(join(root, 'a.js'), 'mine\n');
    const changes: Change[] = [{
      kind: 'conflict',
      path: 'a.ts',
      content: 'theirs\n',
      needsApproval: true,
      replaces: 'a.js',
    }];

    await changesWrite(changes, root, approveAll, vi.fn());

    const files = await readdir(root);
    const text = await textAt('a.ts');
    const backup = await textAt('a.js.bak');
    const sorted = files.toSorted(byName);
    expect(sorted).toEqual(['a.js.bak', 'a.ts']);
    expect(text).toBe('theirs\n');
    expect(backup).toBe('mine\n');
  });

  it('leaves a declined conflict untouched, says so and goes on', async () => {
    await writeFile(join(root, 'a.ts'), 'mine\n');
    const onNotice = vi.fn();
    const changes = [
      changeOf('conflict', 'a.ts', 'theirs\n'),
      changeOf('create', 'b.ts', 'b\n'),
    ];

    await changesWrite(changes, root, declineAll, onNotice);

    const text = await textAt('a.ts');
    const created = await textAt('b.ts');
    const backupStat = stat(join(root, 'a.ts.bak'));
    expect(text).toBe('mine\n');
    expect(created).toBe('b\n');
    await expect(backupStat).rejects.toThrow('ENOENT');
    expect(onNotice).toHaveBeenCalledExactlyOnceWith('Kept a.ts as it is: replacing it was declined');
  });

  it('deletes a removal alone, unasked, and names it', async () => {
    await writeFile(join(root, 'ours.md'), 'ours\n');
    await writeFile(join(root, 'mine.md'), 'mine\n');
    const approved = vi.fn(declineAll);
    const onNotice = vi.fn();
    const changes: Change[] = [
      {
        kind: 'remove',
        path: 'ours.md',
        needsApproval: false,
      },
      changeOf('create', 'b.ts', 'b\n'),
    ];

    await changesWrite(changes, root, approved, onNotice);

    const left = await readdir(root);
    const names = new Set(left);
    const expected = new Set(['b.ts', 'mine.md']);
    expect(names).toStrictEqual(expected);
    expect(approved).not.toHaveBeenCalled();
    expect(onNotice).toHaveBeenCalledExactlyOnceWith('Removed ours.md: linteljs no longer writes it');
  });

  it('refuses a removal reached through a symbolic link, leaving its target in place', async () => {
    const prefix = join(tmpdir(), 'linteljs-changes-outside-');
    const outside = await mkdtemp(prefix);
    await writeFile(join(outside, 'a.md'), 'mine\n');
    await symlink(outside, join(root, 'link'));
    const changes: Change[] = [
      {
        kind: 'remove',
        path: 'link/a.md',
        needsApproval: false,
      },
    ];

    const writing = changesWrite(changes, root, approveAll, vi.fn());

    await expect(writing).rejects.toThrow('a parent directory is a symbolic link');
    const text = await readFile(join(outside, 'a.md'), 'utf8');
    expect(text).toBe('mine\n');
  });

  it.each([
    '.husky/pre-commit',
    'apps/x/.husky/pre-commit',
    'packages/x/.husky/commit-msg',
  ])('makes the hook %s executable', async (path) => {
    const changes = [changeOf('create', path, 'pnpm lint-staged\n')];

    await changesWrite(changes, root, approveAll, vi.fn());

    const mode = await modeAt(path);
    expect(mode).toBe(0o755);
  });

  it.each([
    'src/a.ts',
    'src/.husky/pre-commit',
    'apps/x/y/.husky/pre-commit',
    'lib/x/.husky/pre-commit',
  ])('leaves %s not executable', async (path) => {
    const changes = [changeOf('create', path, 'a\n')];

    await changesWrite(changes, root, approveAll, vi.fn());

    const mode = await modeAt(path);
    const executable = mode & 0o111;
    expect(executable).toBe(0);
  });

  it('writes the changes in their order', async () => {
    const changes = [
      changeOf('create', 'a.ts', 'first\n'),
      changeOf('update', 'a.ts', 'second\n'),
    ];

    await changesWrite(changes, root, approveAll, vi.fn());

    const text = await textAt('a.ts');
    expect(text).toBe('second\n');
  });

  it('refuses a path outside the root', async () => {
    const changes = [changeOf('create', '../outside.ts', 'a\n')];

    const writing = changesWrite(changes, root, approveAll, vi.fn());

    await expect(writing).rejects.toThrow('target must be a relative path inside the project');
  });

  it('refuses a conflict reached through a symbolic link, leaving its target in place', async () => {
    const prefix = join(tmpdir(), 'linteljs-changes-outside-');
    const outside = await mkdtemp(prefix);
    await writeFile(join(outside, 'a.ts'), 'mine\n');
    await symlink(outside, join(root, 'link'));
    const changes = [changeOf('conflict', 'link/a.ts', 'theirs\n')];

    const writing = changesWrite(changes, root, approveAll, vi.fn());

    await expect(writing).rejects.toThrow('a parent directory is a symbolic link');
    const text = await readFile(join(outside, 'a.ts'), 'utf8');
    const backupStat = stat(join(outside, 'a.ts.bak'));
    expect(text).toBe('mine\n');
    await expect(backupStat).rejects.toThrow('ENOENT');

    await rm(outside, {
      recursive: true,
      force: true,
    });
  });
});
