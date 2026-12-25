import {
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  it,
} from 'vitest';

import { legacyConfigNoticesOf } from './legacyConfigUtils';

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-legacy-config-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('names a 1.x config, says what holds the answers now, and leaves the file', async () => {
  const path = join(root, 'lintel.config.json');

  await writeFile(path, '{}\n');

  const notices = await legacyConfigNoticesOf(root);
  const text = await readFile(path, 'utf8');

  expect(notices).toStrictEqual([
    'lintel.config.json is from 1.x and no longer read: linteljs.config.json holds your answers now, so you can '
    + 'delete the old file.',
  ]);

  expect(text).toBe('{}\n');
});

it('says nothing where there is only the config of now', async () => {
  await writeFile(join(root, 'linteljs.config.json'), '{}\n');

  const notices = await legacyConfigNoticesOf(root);

  expect(notices).toStrictEqual([]);
});
