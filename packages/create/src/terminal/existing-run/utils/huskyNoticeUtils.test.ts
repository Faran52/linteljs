import {
  mkdir,
  mkdtemp,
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

import { type Change, type World } from '@reconcile/types';

import { huskyNoticesOf } from './huskyNoticeUtils';

const SOURCED = '#!/usr/bin/env sh\n. "$(dirname -- "$0")/_/husky.sh"\n\nnpm test\n';

const HOOKS = {
  '.husky/commit-msg': SOURCED,
  '.husky/lib/setup': SOURCED,
  '.husky/post-merge': '# was . "$(dirname -- "$0")/_/husky.sh"\nnpm ci\n',
  '.husky/pre-commit': SOURCED,
  '.husky/pre-push': SOURCED,
  'docs/.husky/pre-push': SOURCED,
  'docs/pre-push': SOURCED,
};

const REPLACED: Change = {
  kind: 'conflict',
  path: '.husky/pre-commit',
  content: 'lint-staged\n',
  needsApproval: true,
};

let root = '';

const noticesOf = async (devDependencies: Record<string, string>): Promise<string[]> => {
  const manifest = JSON.stringify({ devDependencies });
  const world: World = new Map([['package.json', manifest]]);
  const tracked = [...Object.keys(HOOKS), '.husky/deleted'];

  return await huskyNoticesOf(root, world, [REPLACED], tracked);
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-husky-');

  root = await mkdtemp(prefix);
  await mkdir(join(root, '.husky/lib'), { recursive: true });
  await mkdir(join(root, 'docs/.husky'), { recursive: true });

  for (const [path, text] of Object.entries(HOOKS)) {
    await writeFile(join(root, path), text);
  }
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it('names the hooks it leaves that still load husky.sh', async () => {
  const notices = await noticesOf({ husky: '^9.1.7' });

  expect(notices).toStrictEqual([
    'Husky 9 warns about the line that loads husky.sh, and Husky 10 fails on it: take it out of .husky/commit-msg, '
    + '.husky/pre-push.',
  ]);
});

it('says nothing where no hook it leaves loads it', async () => {
  await writeFile(join(root, '.husky/commit-msg'), 'npm test\n');
  await writeFile(join(root, '.husky/pre-push'), 'npm test\n');

  const notices = await noticesOf({ husky: '^9.1.7' });

  expect(notices).toStrictEqual([]);
});

it.each([
  ['Husky 8, which runs on it', { husky: '^8.0.3' }],
  ['no Husky', {}],
])('says nothing under %s', async (_name, packages) => {
  const notices = await noticesOf(packages);

  expect(notices).toStrictEqual([]);
});
