// @vitest-environment node
import { createContext } from 'astro/middleware';

const listen = vi.hoisted(() => {
  return vi.fn();
});

vi.mock('@mocks/msw/node', () => {
  const mocked = {
    server: {
      listen,
      resetHandlers: vi.fn(),
      close: vi.fn(),
    },
  };

  return mocked;
});

describe('middleware', () => {
  beforeEach(() => {
    vi.resetModules();
    listen.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('starts the mock server in development, letting other requests through', async () => {
    await import('./middleware');

    expect(listen).toHaveBeenCalledExactlyOnceWith({ onUnhandledFrame: 'bypass' });
  });

  it('starts nothing outside development', async () => {
    vi.stubEnv('DEV', false);

    await import('./middleware');

    expect(listen).not.toHaveBeenCalled();
  });

  it('answers what the page answers', async () => {
    const { onRequest } = await import('./middleware');
    const page = new Response('page');
    const context = createContext({
      request: new Request('http://localhost/'),
      defaultLocale: 'en',
      locals: {},
    });

    const response = await onRequest(context, async () => {
      return await Promise.resolve(page);
    });

    expect(response).toBe(page);
  });
});
