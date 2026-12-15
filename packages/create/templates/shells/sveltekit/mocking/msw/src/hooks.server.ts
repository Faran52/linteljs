import { dev } from '$app/env';

import type { ServerInit } from '@sveltejs/kit/hooks';

export { languageHandle as handle } from '@i18n/utils/languageHandleUtils';

// Requests the server makes, such as the contact action's, never reach the browser worker.
export const init: ServerInit = async () => {
  if (dev) {
    const { server } = await import('@mocks/msw/node');

    server.listen({ onUnhandledFrame: 'bypass' });
  }
};
