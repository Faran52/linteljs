import { type OffersOf, shippedOffers } from '@mocks/shippedOffers';
import { omit } from 'es-toolkit';
import {
  beforeAll,
  expect,
  it,
} from 'vitest';

import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve';

import { configRecord } from '../../record/config/configRecord';
import { catalogReader } from '../catalog/catalogReader';
import { manifestReader } from '../manifest/manifestReader';

import { ordersReader } from './ordersReader';

import type { TargetId } from '@config/types';
import type { Plan } from '@resolve/types';

const planOf = async (target: TargetId): Promise<Plan> => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);

  return planResolve({
    directory: '/work/app',
    projects: [{ answered: { target, layout: 'single' } }],
    host: {
      packageManager: 'pnpm',
      packageManagerVersion: '12.9.0',
      nodeVersion: '26.0.0',
    },
    install: true,
  }, questions, () => {
    return catalog;
  });
};

let offersOf: OffersOf;

beforeAll(async () => {
  offersOf = await shippedOffers();
});

it('reads one order per project, a single layout\'s named for the repository', async () => {
  const plan = await planOf('vite-react');
  const text = configRecord(plan, offersOf);

  const orders = ordersReader(text, 'repo', offersOf);

  expect(orders).toMatchObject([{
    name: 'repo',
    answers: {
      ...omit(plan.workspace, ['name', 'packageName']),
      target: 'vite-react',
      testing: 'vitest',
    },
  }]);
});

it('keeps a monorepo project\'s own name', async () => {
  const plan = await planOf('vite-react');
  const [project] = plan.projects;
  const monorepo: Plan = {
    ...plan,
    workspace: {
      ...plan.workspace,
      layout: 'monorepo',
    },
    projects: [{
      ...project,
      name: 'web',
      answers: {
        ...project.answers,
        layout: 'monorepo',
      },
    }],
  };
  const text = configRecord(monorepo, offersOf);

  const [order] = ordersReader(text, 'repo', offersOf);

  expect(order?.name).toBe('web');
});
