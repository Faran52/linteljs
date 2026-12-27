import {
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { CONFIG_SCHEMA_URL, CURRENT_SCHEMA_VERSION } from '@answers';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { type RecordedWorkspace } from '@choices/read/workspace/workspaceReader';

import { recordedRawOf, recordedRead } from './recordedUtils';

const WORKSPACE: RecordedWorkspace = {
  host: {
    packageManager: 'yarn',
    packageManagerVersion: '4.9.0',
    nodeVersion: '26.0.0',
  },
  answers: {},
  projects: [{ name: 'web', answered: { target: 'next' } }],
};

const RECORD = JSON.stringify({
  $schema: CONFIG_SCHEMA_URL,
  schemaVersion: CURRENT_SCHEMA_VERSION,
  ...WORKSPACE.host,
  typeSafety: 'strict',
  agents: [],
  plugins: [],
  projects: [{
    name: 'core',
    target: 'typescript',
    testing: 'vitest',
    libraries: [],
  }],
});

it('takes the name of the root package, less its suffix', () => {
  const raw = recordedRawOf('/work/checkout', {
    ...WORKSPACE,
    rootName: 'shop-workspace',
  }, WORKSPACE.projects);

  expect(raw).toStrictEqual({
    directory: '/work/checkout',
    workspaceName: 'shop',
    projects: WORKSPACE.projects,
    host: WORKSPACE.host,
  });
});

it('keeps a -workspace that does not end the name', () => {
  const { workspaceName } = recordedRawOf('/work/checkout', {
    ...WORKSPACE,
    rootName: 'shop-workspace-tools',
  }, WORKSPACE.projects);

  expect(workspaceName).toBe('shop-workspace-tools');
});

it('keeps the whole name of a single repo', () => {
  const { workspaceName } = recordedRawOf('/work/checkout', {
    ...WORKSPACE,
    answers: { layout: 'single' },
    rootName: '@me/shop-workspace',
  }, WORKSPACE.projects);

  expect(workspaceName).toBe('@me/shop-workspace');
});

it('leaves the name to the directory where the root has none', () => {
  const raw = recordedRawOf('/work/checkout', WORKSPACE, WORKSPACE.projects);

  expect(raw).not.toHaveProperty('workspaceName');
});

it('reads the workspace of a directory, and knows every target', async () => {
  const prefix = join(tmpdir(), 'linteljs-recorded-');
  const root = await mkdtemp(prefix);
  const questions = await manifestReader();
  const reading = recordedRead(root, questions);

  await expect(reading).rejects.toThrow('there is no linteljs.config.json here');

  await writeFile(join(root, 'linteljs.config.json'), RECORD);

  const { workspace, catalogOf } = await recordedRead(root, questions);
  const catalog = catalogOf('expo');

  await rm(root, { recursive: true });

  expect(workspace.projects[0].answered.target).toBe('typescript');
  expect(catalog.values.testing).toContain('jest');
});
