import { defineEnvVars } from '@sveltejs/kit/env';
import { building, dev } from '$app/env';

const LOCAL_API_URL = 'http://localhost:3000/api';

// Kit runs the schema at build and at start: a build needs no address, a production server needs its own.
export const variables = defineEnvVars({
  API_URL: {
    schema: (value: string | undefined): string => {
      if (value !== undefined && value !== '') {
        return value;
      }

      if (dev || building) {
        return LOCAL_API_URL;
      }

      throw new Error('API_URL is not set: the server needs the address of the API it calls.');
    },
  },
});
