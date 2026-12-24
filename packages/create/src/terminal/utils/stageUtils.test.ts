import { silentPrinter } from '@mocks/silentPrinter';
import {
  expect,
  it,
  vi,
} from 'vitest';

import { staged } from './stageUtils';

it('prints the label before the run and the time it took after, and answers what the run did', async () => {
  const sink = silentPrinter();
  const clock = vi.spyOn(performance, 'now');

  clock.mockReturnValueOnce(1000);
  clock.mockReturnValueOnce(1250);

  const order: string[] = [];

  vi.mocked(sink.stage)
    .mockImplementation((label) => {
      order.push(`start ${label}`);
    });

  vi.mocked(sink.stageDone)
    .mockImplementation((label) => {
      order.push(`done ${label}`);
    });

  const done = await staged(sink, 'Plan', async () => {
    order.push('run');

    return await Promise.resolve('planned');
  });

  expect(done).toBe('planned');

  expect(order).toStrictEqual([
    'start Plan',
    'run',
    'done Plan',
  ]);

  expect(sink.stageDone).toHaveBeenCalledExactlyOnceWith('Plan', 250);
});
