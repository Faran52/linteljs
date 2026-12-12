import { type OffersOf, shippedOffers } from '@mocks/shippedOffers';
import {
  beforeAll,
  expect,
  it,
} from 'vitest';

import { DEFAULT_ANSWERS } from '@answers';

import { configRecord } from '../../record/config/configRecord';

import { ordersReader } from './ordersReader';

let offersOf: OffersOf;

beforeAll(async () => {
  offersOf = await shippedOffers();
});

it('reads one order per project, a single layout\'s named for the repository', () => {
  const text = configRecord([{
    name: 'app',
    answers: { target: 'vite-vue' },
  }], offersOf);
  const orders = ordersReader(text, 'repo', offersOf);

  expect(orders).toEqual([{
    name: 'repo',
    answers: {
      ...DEFAULT_ANSWERS,
      target: 'vite-vue',
    },
  }]);
});

it('keeps a monorepo project\'s own name', () => {
  const text = configRecord([{
    name: 'web',
    answers: {
      target: 'vite-react',
      layout: 'monorepo',
    },
  }], offersOf);
  const [order] = ordersReader(text, 'repo', offersOf);

  expect(order?.name).toBe('web');
});
