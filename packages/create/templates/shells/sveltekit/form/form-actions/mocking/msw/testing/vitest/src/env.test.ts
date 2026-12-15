import { variables } from './env';

const environment = vi.hoisted(() => {
  const flags = {
    building: false,
    dev: false,
  };

  return flags;
});

vi.mock('$app/env', () => {
  return environment;
});

const LOCAL = { value: 'http://localhost:3000/api' };

const { validate } = variables.API_URL.schema['~standard'];

describe('API_URL', () => {
  beforeEach(() => {
    environment.building = false;
    environment.dev = false;
  });

  it('answers the address it holds', () => {
    const answer = validate('https://api.example.com/v1');

    expect(answer).toEqual({ value: 'https://api.example.com/v1' });
  });

  it('answers the local address in development when unset', () => {
    environment.dev = true;

    const answer = validate(undefined);

    expect(answer).toEqual(LOCAL);
  });

  it('answers the local address while building when unset', () => {
    environment.building = true;

    const answer = validate(undefined);

    expect(answer).toEqual(LOCAL);
  });

  it.each([undefined, ''])('refuses to guess an address in production for %j, naming the variable', async (value) => {
    const answer = await validate(value);
    const messages = answer.issues
      ?.map(({ message }) => {
        return message;
      });

    expect(messages).toStrictEqual(['API_URL is not set: the server needs the address of the API it calls.']);
  });
});
