import { apiUrl } from './apiUrl';

const getSecret = vi.hoisted(() => {
  return vi.fn<(name: string) => string | undefined>();
});

vi.mock('astro:env/server', () => {
  const mocked = { getSecret };

  return mocked;
});

describe('apiUrl', () => {
  beforeEach(() => {
    getSecret.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('answers the address API_URL holds', () => {
    getSecret.mockReturnValue('https://api.example.com/v1');

    const address = apiUrl();

    expect(address).toBe('https://api.example.com/v1');
    expect(getSecret).toHaveBeenCalledExactlyOnceWith('API_URL');
  });

  it('answers the local address outside production when API_URL is unset', () => {
    const address = apiUrl();

    expect(address).toBe('http://localhost:3000/api');
  });

  it.each([undefined, ''])('refuses to guess an address in production for %j, naming the variable', (value) => {
    getSecret.mockReturnValue(value);
    vi.stubEnv('PROD', true);

    expect(apiUrl).toThrow('API_URL');
  });
});
