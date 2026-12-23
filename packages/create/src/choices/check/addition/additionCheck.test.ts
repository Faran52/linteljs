import {
  mkdir,
  mkdtemp,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  it,
} from 'vitest';

import { Refused } from '../../errors/refused/refusedError';
import { type RecordedWorkspace } from '../../read/workspace/workspaceReader';

import { additionCheck } from './additionCheck';

const WORKSPACE: RecordedWorkspace = {
  rootName: 'shop-workspace',
  host: {
    packageManager: 'pnpm',
    packageManagerVersion: '12.0.0',
    nodeVersion: '26.0.0',
  },
  answers: { layout: 'monorepo' },
  projects: [
    {
      name: 'web',
      answered: { target: 'next' },
    },
  ],
};

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-addition-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

const holding = (count: number): RecordedWorkspace => {
  const [first] = WORKSPACE.projects;
  const rest = Array.from({ length: count - 1 }, (_, index) => {
    const project = {
      name: `app-${String(index)}`,
      answered: { target: 'next' },
    };

    return project;
  });
  const workspace: RecordedWorkspace = {
    ...WORKSPACE,
    projects: [first, ...rest],
  };

  return workspace;
};

it('passes a new name, the twentieth project included', async () => {
  const workspace = holding(19);

  const checking = additionCheck(root, 'mobile', workspace);

  await expect(checking).resolves.toBeUndefined();
});

it.each<[string, string, RecordedWorkspace, string]>([
  [
    'a single repo',
    'mobile',
    {
      ...WORKSPACE,
      answers: { layout: 'single' },
    },
    'records a single repo',
  ],
  [
    'a recorded name',
    'web',
    WORKSPACE,
    'web is a project already',
  ],
  [
    'the name of the root package',
    'shop',
    {
      ...WORKSPACE,
      rootName: 'shop',
    },
    'project name "shop" is the root package\'s',
  ],
  [
    'a 21st project',
    'mobile',
    holding(20),
    'a monorepo holds 1 to 20 projects, and this one is full',
  ],
])('refuses %s', async (_, name, workspace, message) => {
  const checking = additionCheck(root, name, workspace);

  await expect(checking).rejects.toThrow(Refused);
  await expect(checking).rejects.toThrow(message);
});

it.each(['apps', 'packages'])('refuses a name %s/ already holds', async (parent) => {
  await mkdir(join(root, parent, 'mobile'), { recursive: true });

  const checking = additionCheck(root, 'mobile', WORKSPACE);

  await expect(checking).rejects.toThrow(`${parent}/mobile exists already`);
});
