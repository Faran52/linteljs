import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { AppProviders } from '@lib/providers/AppProviders';
import { applyDocumentDirection, initI18n } from '@i18n/i18n';

import { App } from './App';

import './index.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Element #root not found');
}

// Before the first render, so the first paint is already in the reader's language and direction.
applyDocumentDirection(initI18n().language);

createRoot(root).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
);

if (import.meta.env.DEV && !import.meta.env.SSR) {
  import('@mocks/msw/browser')
    .then(async ({ worker }) => {
      await worker.start({ onUnhandledFrame: 'bypass' });
    })
    .catch((err: unknown) => {
      console.error(err);
    });
}
