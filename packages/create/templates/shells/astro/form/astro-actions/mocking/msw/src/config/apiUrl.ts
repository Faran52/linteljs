import { getSecret } from 'astro:env/server';

const LOCAL_API_URL = 'http://localhost:3000/api';

// Read at call time, so a build needs no address and a running server needs its own.
export const apiUrl = (): string => {
  const configured = getSecret('API_URL');

  if (configured !== undefined && configured !== '') {
    return configured;
  }

  if (import.meta.env.PROD) {
    throw new Error('API_URL is not set: the server needs the address of the API it calls.');
  }

  return LOCAL_API_URL;
};
