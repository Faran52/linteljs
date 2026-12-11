import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  it,
} from 'vitest';

import { manifestReader } from '../manifest/manifestReader';

import { catalogReader } from './catalogReader';

// A path ending in `/` is a folder, any other a file with that text.
const TREE: Record<string, string> = {
  'common/languages/en/': '',
  'common/languages/ja/': '',
  'shells/demo/share.json': '{ "defaults": { "testing": "vitest", "libraries": ["zod"] } }',
  'shells/demo/base/src/': '',
  'shells/demo/browsers/chrome/': '',
  'shells/demo/testing/vitest/': '',
  'shells/demo/mocking/msw/testing/vitest/': '',
  'shells/demo/styling/share.json': '{ "groups": { "atomic": ["stylex", "tailwind"] } }',
  'shells/demo/styling/atomic/': '',
  'shells/demo/libraries/es-toolkit/': '',
  'shells/demo/libraries/zod-off/': '',
  'shells/bare/base/': '',
  'shells/no-value/testing/mocha/': '',
  'shells/no-group-value/styling/share.json': '{ "groups": { "sheets": ["css", "tailwind"] } }',
  'shells/no-group-value/styling/sheets/': '',
  'shells/no-off-value/libraries/lodash-off/': '',
  'shells/not-object/testing/share.json': '[]',
  'shells/not-object/testing/vitest/': '',
  'shells/bad-default/share.json': '{ "defaults": { "libraries": [1] } }',
};

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'catalog-reader-');

  root = await mkdtemp(prefix);

  for (const [path, text] of Object.entries(TREE)) {
    const full = join(root, path);

    if (path.endsWith('/')) {
      await mkdir(full, { recursive: true });
    }
    else {
      await mkdir(dirname(full), { recursive: true });
      await writeFile(full, text);
    }
  }
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('offers what each question folder covers at its top level, with the languages and shell defaults', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, root, 'demo');

  expect(catalog).toEqual({
    values: {
      testing: ['vitest'],
      libraries: ['es-toolkit'],
      styling: ['stylex', 'tailwind'],
      mocking: ['msw'],
    },
    languages: ['en', 'ja'],
    defaults: {
      testing: 'vitest',
      libraries: ['zod'],
    },
  });
});

it('reads a shell with no question folder and no share.json as offering nothing', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, root, 'bare');

  expect([catalog.values, catalog.defaults]).toEqual([{}, {}]);
});

it.each([
  ['no-value', 'shells/no-value/testing/mocha names no value of testing: mocha'],
  ['no-group-value', 'shells/no-group-value/styling/sheets names no value of styling: css'],
  ['no-off-value', 'shells/no-off-value/libraries/lodash-off names no value of libraries: lodash'],
  ['not-object', 'shells/not-object/testing/share.json is not an object'],
  ['bad-default', 'share key libraries must be a list of strings'],
])('refuses the %s shell', async (shell, message) => {
  const questions = await manifestReader();

  const reading = catalogReader(questions, root, shell);

  await expect(reading).rejects.toThrow(message);
});
