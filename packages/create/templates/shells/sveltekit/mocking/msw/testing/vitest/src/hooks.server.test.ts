// @vitest-environment node
import { server } from '@mocks/msw/node';

import { init } from './hooks.server';

const environment = vi.hoisted(() => {
  const flags = { dev: true };

  return flags;
});

vi.mock('$app/env', () => {
  return environment;
});

describe('the server start', () => {
  it.each([
    { dev: true, calls: [[{ onUnhandledFrame: 'bypass' }]] },
    { dev: false, calls: [] },
  ])('answers server requests from MSW only in development (dev: $dev)', async ({ dev, calls }) => {
    const listen = vi
      .spyOn(server, 'listen')
      .mockReturnValue();

    environment.dev = dev;
    await init();

    expect(listen.mock.calls).toStrictEqual(calls);
  });
});
