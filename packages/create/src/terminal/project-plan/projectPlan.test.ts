import { silentPrinter } from '@mocks/silentPrinter';
import {
  afterEach,
  expect,
  it,
  vi,
} from 'vitest';

import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';

import { checksRun } from '../../verify/run/checks/checksRun';

import { type Planning, projectPlan } from './projectPlan';

vi.mock('../../verify/run/checks/checksRun', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../verify/run/checks/checksRun')>();

  const mocked = { checksRun: vi.fn(real.checksRun) };

  return mocked;
});

const questions = await manifestReader();
const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, ['typescript']);

const PLANNING: Planning = {
  raw: {
    directory: '/work/shop',
    projects: [{ answered: { target: 'typescript' } }],
    host: {
      packageManager: 'pnpm',
      packageManagerVersion: '12.5.1',
      nodeVersion: '26.0.0',
    },
    install: false,
  },
  questions,
  catalogOf,
};

afterEach(() => {
  vi.clearAllMocks();
});

it('plans the workspace and builds its Tree, the record included', async () => {
  const { plan, tree } = await projectPlan(PLANNING, silentPrinter());
  const record = tree.writes
    .find(({ path }) => {
      return path === 'linteljs.config.json';
    });

  expect(plan.workspace.name).toBe('shop');
  expect(record?.content).toContain('"target": "typescript"');
});

it('prints each finding and throws when the Tree fails a check', async () => {
  const finding = {
    check: 'missing-file',
    path: 'src/main.tsx',
    detail: 'gone',
  } satisfies ReturnType<typeof checksRun>[number];

  vi.mocked(checksRun).mockReturnValueOnce([finding]);

  const sink = silentPrinter();
  const planning = projectPlan(PLANNING, sink);

  await expect(planning).rejects.toThrow('failed 1 check(s): nothing was written');
  expect(sink.notice).toHaveBeenCalledExactlyOnceWith('missing-file src/main.tsx: gone');
});
