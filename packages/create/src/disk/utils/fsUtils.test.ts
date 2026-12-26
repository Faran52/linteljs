import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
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
} from 'vitest';

import {
  contentIfPresent,
  directoriesIn,
  emptyFolderRemove,
  entryExists,
  exists,
  fileModeSet,
  fileRemove,
  fileRename,
  filesUnder,
  freeBackup,
  hasCode,
  isExecutableFile,
  readIfPresent,
} from './fsUtils';

let cwd = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-fs-');
  cwd = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(cwd, {
    recursive: true,
    force: true,
  });
});

describe('hasCode', () => {
  it('recognises only an error carrying that code', () => {
    const goneError = Object.assign(new Error('gone'), { code: 'ENOENT' });
    const matchesGone = hasCode(goneError, 'ENOENT');
    expect(matchesGone).toBe(true);
    const deniedError = Object.assign(new Error('denied'), { code: 'EACCES' });
    const matchesDenied = hasCode(deniedError, 'ENOENT');
    expect(matchesDenied).toBe(false);
    const matchesCodeless = hasCode(new Error('no code at all'), 'ENOENT');
    expect(matchesCodeless).toBe(false);
    const matchesString = hasCode('not even an error', 'ENOENT');
    expect(matchesString).toBe(false);
    const matchesPlainObject = hasCode({ code: 'ENOENT' }, 'ENOENT');
    expect(matchesPlainObject).toBe(false);
  });
});

describe('isExecutableFile', () => {
  it('takes an executable file and refuses a plain one, a directory and absence', async () => {
    await writeFile(join(cwd, 'tool'), '', 'utf8');
    await chmod(join(cwd, 'tool'), 0o755);
    await writeFile(join(cwd, 'plain.txt'), '', 'utf8');

    const toolIsExecutableFile = isExecutableFile(join(cwd, 'tool'));
    expect(toolIsExecutableFile).toBe(true);
    const plainTxtIsExecutableFile = isExecutableFile(join(cwd, 'plain.txt'));
    expect(plainTxtIsExecutableFile).toBe(false);
    const cwdIsExecutableFile = isExecutableFile(cwd);
    expect(cwdIsExecutableFile).toBe(false);
    const absentIsExecutableFile = isExecutableFile(join(cwd, 'absent'));
    expect(absentIsExecutableFile).toBe(false);
  });
});

describe('exists', () => {
  it('answers true for a file and for the directory holding it', async () => {
    await writeFile(join(cwd, 'present.txt'), 'text\n', 'utf8');

    const presentTxtExists = await exists(join(cwd, 'present.txt'));
    expect(presentTxtExists).toBe(true);
    const cwdExists = await exists(cwd);
    expect(cwdExists).toBe(true);
  });

  it('answers false for absence, which is what the guards it replaces asked', async () => {
    const absentTxtExists = await exists(join(cwd, 'absent.txt'));
    expect(absentTxtExists).toBe(false);
  });
});

describe('entryExists', () => {
  it('sees live and dangling symlink directory entries without following them', async () => {
    await writeFile(join(cwd, 'target.txt'), 'text\n', 'utf8');
    await symlink('target.txt', join(cwd, 'live.txt'));
    await symlink('missing.txt', join(cwd, 'dangling.txt'));

    const liveExists = await entryExists(join(cwd, 'live.txt'));
    expect(liveExists).toBe(true);
    const danglingExists = await entryExists(join(cwd, 'dangling.txt'));
    expect(danglingExists).toBe(true);
    const absentExists = await entryExists(join(cwd, 'absent.txt'));
    expect(absentExists).toBe(false);
  });

  it('rethrows a failure that is not absence', async () => {
    await writeFile(join(cwd, 'file.txt'), 'text\n', 'utf8');

    const promise = entryExists(join(cwd, 'file.txt', 'below.txt'));
    await expect(promise).rejects.toThrow();
  });
});

describe('readIfPresent', () => {
  it('reads a file that exists', async () => {
    await writeFile(join(cwd, 'present.txt'), 'text\n', 'utf8');

    const file = await readIfPresent(join(cwd, 'present.txt'));
    expect(file).toBe('text\n');
  });

  it('reads absence as null, which is the merge input for a fresh project', async () => {
    const file = await readIfPresent(join(cwd, 'absent.txt'));
    expect(file).toBeNull();
  });

  it('rethrows a failure that is not absence', async () => {
    const reading = readIfPresent(cwd);
    await expect(reading).rejects.toThrow();
  });
});

describe('contentIfPresent', () => {
  it('reads UTF-8 as its text, a byte order mark kept', async () => {
    await writeFile(join(cwd, 'present.txt'), '\uFEFFtext\n', 'utf8');

    const content = await contentIfPresent(join(cwd, 'present.txt'));
    expect(content).toBe('\uFEFFtext\n');
  });

  it('reads what is not UTF-8 as its bytes', async () => {
    const bytes = Buffer.from([
      0x89,
      0x50,
      0xFF,
    ]);
    await writeFile(join(cwd, 'icon.png'), bytes);

    const content = await contentIfPresent(join(cwd, 'icon.png'));
    expect(content).toStrictEqual(bytes);
  });

  it('reads absence as null', async () => {
    const content = await contentIfPresent(join(cwd, 'absent.txt'));
    expect(content).toBeNull();
  });
});

describe('directoriesIn', () => {
  it('answers nothing for a missing directory', async () => {
    const actual = await directoriesIn(join(cwd, 'missing'));
    expect(actual).toEqual([]);
  });

  it('answers the directories alone, sorted', async () => {
    await mkdir(join(cwd, 'b'));
    await mkdir(join(cwd, 'a'));
    await mkdir(join(cwd, 'C'));
    await writeFile(join(cwd, 'd.txt'), 'd', 'utf8');

    const actual = await directoriesIn(cwd);

    expect(actual).toEqual([
      'a',
      'b',
      'C',
    ]);
  });
});

describe('filesUnder', () => {
  it('answers nothing for a missing directory', async () => {
    const actual = await filesUnder(join(cwd, 'missing'));
    expect(actual).toEqual([]);
  });

  it('answers every file below, dotfiles included, relative and sorted', async () => {
    await mkdir(join(cwd, 'b', '.c'), { recursive: true });
    await writeFile(join(cwd, 'b', '.c', 'd.txt'), 'd', 'utf8');
    await writeFile(join(cwd, '.a'), 'a', 'utf8');

    const actual = await filesUnder(cwd);
    expect(actual).toEqual(['.a', 'b/.c/d.txt']);
  });

  it('answers with forward slashes where the platform separates by backslashes', async () => {
    const { win32, ...paths } = await vi.importActual<typeof import('node:path')>('node:path');

    vi.resetModules();

    vi.doMock('node:path', () => {
      const windows = {
        ...paths,
        relative: win32.relative,
        sep: win32.sep,
      };
      return windows;
    });

    try {
      await mkdir(join(cwd, 'b', 'c'), { recursive: true });
      await writeFile(join(cwd, 'b', 'c', 'd.txt'), 'd', 'utf8');

      const onWindows = await import('./fsUtils');
      const actual = await onWindows.filesUnder(cwd);
      expect(actual).toEqual(['b/c/d.txt']);
    }
    finally {
      vi.doUnmock('node:path');
      vi.resetModules();
    }
  });
});

describe('freeBackup', () => {
  it('names .bak, then .bak.1, then .bak.2, never over an earlier backup', async () => {
    const first = await freeBackup(cwd, 'eslint.config.js');
    expect(first).toBe('eslint.config.js.bak');

    await writeFile(join(cwd, first), 'one\n', 'utf8');
    const second = await freeBackup(cwd, 'eslint.config.js');
    expect(second).toBe('eslint.config.js.bak.1');

    await symlink('missing.txt', join(cwd, second));
    const third = await freeBackup(cwd, 'eslint.config.js');
    expect(third).toBe('eslint.config.js.bak.2');
  });

  it('looks under the root it is given', async () => {
    await mkdir(join(cwd, 'app'));
    await writeFile(join(cwd, 'app', 'a.txt'), 'two\n', 'utf8');
    await writeFile(join(cwd, 'app', 'a.txt.bak'), 'one\n', 'utf8');

    const actual = await freeBackup(join(cwd, 'app'), 'a.txt');
    expect(actual).toBe('a.txt.bak.1');
  });
});

describe('fileRename', () => {
  it('moves a file to its new path', async () => {
    const from = join(cwd, 'a.ts');
    const to = join(cwd, 'a.ts.bak');
    await writeFile(from, 'a\n');

    await fileRename(from, to);

    const moved = await readFile(to, 'utf8');
    const isLeft = await exists(from);
    expect(moved).toBe('a\n');
    expect(isLeft).toBe(false);
  });
});

describe('fileRemove', () => {
  it('deletes the one file', async () => {
    const path = join(cwd, 'a.ts');
    const beside = join(cwd, 'b.ts');
    await writeFile(path, 'a\n');
    await writeFile(beside, 'b\n');

    await fileRemove(path);

    const isLeft = await exists(path);
    const isBesideLeft = await exists(beside);
    expect(isLeft).toBe(false);
    expect(isBesideLeft).toBe(true);
  });
});

describe('emptyFolderRemove', () => {
  it('deletes an empty folder and leaves one that holds a file', async () => {
    const empty = join(cwd, 'empty');
    const held = join(cwd, 'held');
    await mkdir(empty);
    await mkdir(held);
    await writeFile(join(held, 'a.ts'), 'a\n');

    await emptyFolderRemove(empty);
    await emptyFolderRemove(held);

    const isEmptyLeft = await exists(empty);
    const isFileLeft = await exists(join(held, 'a.ts'));
    expect(isEmptyLeft).toBe(false);
    expect(isFileLeft).toBe(true);
  });

  it('passes on any other failure', async () => {
    const removing = emptyFolderRemove(join(cwd, 'absent'));

    await expect(removing).rejects.toThrow('ENOENT');
  });
});

describe('fileModeSet', () => {
  it('sets the mode bits', async () => {
    const path = join(cwd, 'hook');
    await writeFile(path, 'a\n');

    await fileModeSet(path, 0o750);

    const entry = await stat(path);
    const mode = entry.mode & 0o777;
    expect(mode).toBe(0o750);
  });
});
