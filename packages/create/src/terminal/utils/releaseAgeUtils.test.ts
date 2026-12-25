import {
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

import { releaseAgeNoticesOf } from './releaseAgeUtils';

const SETTINGS = 'pnpm-workspace.yaml';

const RULE = 'minimumReleaseAge: 2880\n';

const ADDED = 'pnpm-workspace.yaml now has pnpm install only releases that are two days old. If pnpm refuses '
  + 'pnpm-lock.yaml over a newer one, run `pnpm purge --lockfile`, which deletes the lockfile and node_modules, and '
  + 'install again, or wait until that release is two days old.';

const writing = (content: string, kind: 'create' | 'update' = 'update', path = SETTINGS): Change => {
  const change: Change = {
    kind,
    path,
    content,
    needsApproval: false,
  };

  return change;
};

const holding = (text: string | null): World => {
  return new Map([[SETTINGS, text]]);
};

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-release-age-');

  root = await mkdtemp(prefix);
  await writeFile(join(root, 'pnpm-lock.yaml'), '');
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

it.each([
  [
    'a file it writes',
    holding(null),
    writing(RULE, 'create'),
  ],
  [
    'a file of the project',
    holding('overrides:\n  a: 1\n'),
    writing(`overrides:\n  a: 1\n\n${RULE}`),
  ],
  [
    'a file that has it in a comment',
    holding('# minimumReleaseAge: 60\n'),
    writing(`# minimumReleaseAge: 60\n${RULE}`),
  ],
])('says what to do about a refused lockfile where the rule goes in %s', async (_where, world, change) => {
  const notices = await releaseAgeNoticesOf(root, world, [change]);

  expect(notices).toStrictEqual([ADDED]);
});

it.each([
  [
    'the project had the rule',
    holding('minimumReleaseAge: 60\n'),
    writing(`minimumReleaseAge: 60\n${RULE}`),
  ],
  [
    'the file gains something else',
    holding(''),
    writing('minimumReleaseAgeExclude:\n  - a\n'),
  ],
  [
    'another file is written',
    holding(null),
    writing(RULE, 'create', 'notes.yaml'),
  ],
  [
    'the file goes',
    holding(''),
    {
      kind: 'remove',
      path: SETTINGS,
      needsApproval: false,
    } satisfies Change,
  ],
])('says nothing where %s', async (_where, world, change) => {
  const notices = await releaseAgeNoticesOf(root, world, [change]);

  expect(notices).toStrictEqual([]);
});

it('says nothing where there is no lockfile', async () => {
  await rm(join(root, 'pnpm-lock.yaml'));

  const notices = await releaseAgeNoticesOf(root, holding(null), [writing(RULE, 'create')]);

  expect(notices).toStrictEqual([]);
});
