import { expect, it } from 'vitest';

import { TEMPLATES_ROOT } from '@disk';
import { type PlannedWorkspace } from '@resolve/types';

import {
  DISK,
  type Drawn,
  type DrawnFile,
} from '../../../read/drawer/drawerReader';
import { type Share } from '../../../utils/shareUtils';

import {
  filesOf,
  managedRead,
  managerGivenOf,
  rootRead,
} from './folderUtils';

const MONOREPO: PlannedWorkspace = {
  name: 'shop',
  packageName: 'shop',
  isMonorepo: true,
  packageManager: 'npm',
  packageManagerVersion: '12.0.0',
  nodeVersion: '26.0.0',
};

const COMMON: Share = {
  gitignore: ['.env'],
  scripts: { lint: 'eslint .' },
};

const drawnOf = (path: string): Drawn => {
  const file: DrawnFile = {
    path,
    source: `demo/${path}`,
  };
  const drawn: Drawn = {
    name: 'demo',
    files: [file],
    share: {},
  };

  return drawn;
};

it('lists the files of every folder, in order', () => {
  const paths = filesOf([drawnOf('b.ts'), drawnOf('a.ts')])
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(['b.ts', 'a.ts']);
});

it('reads a folder with the share of the manager\'s folder over its own', async () => {
  const given = managerGivenOf(MONOREPO);
  const { files, share } = await managedRead(TEMPLATES_ROOT, 'workspace/root', given, DISK);
  const paths = files
    .map(({ path }) => {
      return path;
    });

  expect(given).toEqual({ packageManager: ['npm'] });
  expect(paths).toContain('tsconfig.json');

  expect(share).toMatchObject({
    scripts: {
      dev: 'node scripts/startProjects.ts',
      typecheck: 'tsc --noEmit',
    },
  });
});

it('gives a monorepo\'s root its own folder and the common ignores alone', async () => {
  const { files, share } = await rootRead(TEMPLATES_ROOT, MONOREPO, COMMON, [{ port: 1 }], DISK);

  expect(files).not.toEqual([]);
  expect(share).toHaveProperty('gitignore', ['.env']);
  expect(share).not.toHaveProperty('port');
});

it('gives a single repo\'s root the project\'s share and no folder', async () => {
  const project: Share = { port: 1 };
  const single: PlannedWorkspace = {
    ...MONOREPO,
    isMonorepo: false,
  };
  const { files, share } = await rootRead(TEMPLATES_ROOT, single, COMMON, [project], DISK);

  expect(files).toEqual([]);
  expect(share).toEqual(project);
});
