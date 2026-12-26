import { rootWithSolid } from '@mocks/solidRoot';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { isSolidOne } from './solidVersionUtils';

describe('isSolidOne', () => {
  it.each([
    ['1.9.21', true],
    ['1.10.0-beta.0', true],
    ['2.0.6', false],
    ['2.0.0-rc.23', false],
    ['10.0.0', false],
  ])('reads solid-js %s under root: %s', async (version, expected) => {
    const root = await rootWithSolid(version);
    const isOne = isSolidOne(root);

    expect(isOne).toBe(expected);
  });

  it('takes a root with no solid-js, and no root, as the current major', async () => {
    const root = await rootWithSolid();
    const isOneWithoutInstall = isSolidOne(root);
    const isOneWithoutRoot = isSolidOne(undefined);

    expect(isOneWithoutInstall).toBe(false);
    expect(isOneWithoutRoot).toBe(false);
  });
});
