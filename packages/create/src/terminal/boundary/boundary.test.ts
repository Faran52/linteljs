import { stderr, stdout } from 'node:process';

import {
  afterEach,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';

import { Cancelled } from '@prompt/errors/cancelled/cancelledError';

import { boundary } from './boundary';

const silenced = (): MockInstance<typeof stderr.write> => {
  return vi.spyOn(stderr, 'write').mockReturnValue(true);
};

afterEach(() => {
  vi.restoreAllMocks();
});

it('exits 0 when the run finishes', async () => {
  const writes = silenced();
  const code = await boundary(async () => {
    await Promise.resolve();
  });

  expect(code).toBe(0);
  expect(writes).not.toHaveBeenCalled();
});

it('exits 130 and prints the cancel on stdout alone', async () => {
  const writes = silenced();
  const said = vi.spyOn(stdout, 'write').mockReturnValue(true);
  const code = await boundary(async () => {
    await Promise.reject(new Cancelled('Cancelled: nothing was written.'));
  });

  expect(code).toBe(130);
  expect(writes).not.toHaveBeenCalled();
  expect(said).toHaveBeenCalledExactlyOnceWith('Cancelled: nothing was written.\n');
});

it('exits 1 with one stderr line on any other error', async () => {
  const writes = silenced();
  const code = await boundary(async () => {
    await Promise.reject(new Error('broken'));
  });

  expect(code).toBe(1);
  expect(writes).toHaveBeenCalledExactlyOnceWith('Error: broken\n');
});
