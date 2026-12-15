import { render } from '@solidjs/web';

import { AppProviders } from '@lib/providers/AppProviders';
import { applyLanguage, detectLanguage } from '@i18n/i18n';

import { App } from './App';

import './index.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Element #root not found');
}

// Before the first render, so the first paint is already in the reader's language and direction.
applyLanguage(detectLanguage());

render(() => {
  return (
    <AppProviders>
      <App />
    </AppProviders>
  );
}, root);
