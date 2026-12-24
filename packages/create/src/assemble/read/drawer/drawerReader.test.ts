import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { DRAWERS_ROOT } from '@mocks/drawersRoot';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  DISK,
  type DiskPort,
  drawerReader,
} from './drawerReader';

const BASE = 'frameworks/react/any/base';

describe('drawerReader', () => {
  let root = '';

  beforeEach(async () => {
    const prefix = join(tmpdir(), 'drawer-reader-');

    root = await mkdtemp(prefix);
  });

  afterEach(async () => {
    await rm(root, {
      recursive: true,
      force: true,
    });
  });

  it('reads the files, suites with them, and the share', async () => {
    const drawn = await drawerReader(DRAWERS_ROOT, BASE);
    const paths = drawn.files
      .map((file) => {
        return file.path;
      });
    const [first] = drawn.files;
    const expectedSource = join(DRAWERS_ROOT, BASE, 'src', 'main.test.txt');

    expect(drawn.name).toBe(BASE);
    expect(paths).toEqual([join('src', 'main.test.txt'), join('src', 'main.txt')]);
    expect(first?.source).toBe(expectedSource);
    expect(drawn.share).toHaveProperty('eslint', { react: true });
  });

  it('reads a drawer with files only as an empty share', async () => {
    await mkdir(join(root, 'files'));
    await writeFile(join(root, 'files', 'a.txt'), 'a', 'utf8');

    const drawn = await drawerReader(root, 'files');

    expect(drawn.share).toEqual({});
  });

  it('leaves the editor $schema out of the share', async () => {
    await mkdir(join(root, 'schema'));
    await writeFile(join(root, 'schema', 'share.json'), '{ "$schema": "../share.schema.json", "eslint": {} }', 'utf8');

    const drawn = await drawerReader(root, 'schema');

    expect(drawn.share).toEqual({ eslint: {} });
  });

  it('refuses a share that is not an object', async () => {
    await mkdir(join(root, 'bad'));
    await writeFile(join(root, 'bad', 'share.json'), '[]', 'utf8');

    const reading = drawerReader(root, 'bad');

    await expect(reading).rejects.toThrow('bad/share.json is not an object');
  });

  it('reads through the disk port it is given', async () => {
    const asked: string[] = [];
    const disk: DiskPort = {
      ...DISK,
      filesUnder: async (path) => {
        asked.push(path);

        return await DISK.filesUnder(path);
      },
      readIfPresent: async (path) => {
        asked.push(path);

        return await DISK.readIfPresent(path);
      },
    };

    const drawn = await drawerReader(DRAWERS_ROOT, BASE, disk);
    const plain = await drawerReader(DRAWERS_ROOT, BASE);
    const directory = join(DRAWERS_ROOT, BASE);

    expect(drawn).toEqual(plain);
    expect(asked).toEqual([directory, join(directory, 'share.json')]);
  });
});
