import {
  expect,
  it,
  vi,
} from 'vitest';

import { TEMPLATES_ROOT } from '@disk';

import { catalogReader } from '../catalog/catalogReader';
import { manifestReader } from '../manifest/manifestReader';

import { catalogsReader } from './catalogsReader';

vi.mock('../catalog/catalogReader', async (importOriginal) => {
  const real = await importOriginal<typeof import('../catalog/catalogReader')>();

  const mocked = { catalogReader: vi.fn(real.catalogReader) };

  return mocked;
});

const questions = await manifestReader();

it('reads each distinct target once and gives a target its own catalog', async () => {
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, [
    'next',
    'expo',
    'next',
  ]);
  const targets = vi.mocked(catalogReader)
    .mock.calls
    .map(([
      ,
      ,
      target,
    ]) => {
      return target;
    });
  const next = catalogOf('next');
  const expo = catalogOf('expo');

  expect(targets).toEqual(['next', 'expo']);
  expect(next.values.testing).toContain('vitest');
  expect(expo.values.testing).toEqual(['jest']);
});

it('throws for a target it was not given', async () => {
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, ['next']);

  const reading = (): void => {
    catalogOf('expo');
  };

  expect(reading).toThrow('no catalog was read for expo');
});
