import { apiUrl } from './apiUrl';

describe('apiUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('answers the address API_URL holds', () => {
    vi.stubEnv('API_URL', 'https://api.example.com/v1');

    const address = apiUrl();

    expect(address).toBe('https://api.example.com/v1');
  });

  it('answers the local address outside production when API_URL is unset', () => {
    vi.stubEnv('API_URL', undefined);

    const address = apiUrl();

    expect(address).toBe('http://localhost:3000/api');
  });

  it.each([undefined, ''])('refuses to guess an address in production for %j, naming the variable', (value) => {
    vi.stubEnv('API_URL', value);
    vi.stubEnv('NODE_ENV', 'production');

    expect(apiUrl).toThrow('API_URL');
  });
});
