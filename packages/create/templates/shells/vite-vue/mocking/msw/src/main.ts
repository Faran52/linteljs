import { createApp } from 'vue';

import { installProviders } from '@lib/providers/installProviders';
import {
  applyLanguage,
  detectLanguage,
  i18n,
} from '@i18n/i18n';

import { router } from '@router/router';

import App from './App.vue';

import '@styles/main.css';

const app = createApp(App);

// Before the mount, so the first paint is already in the reader's language and direction.
applyLanguage(detectLanguage());
installProviders(app);

app
  .use(i18n)
  .use(router)
  .mount('#root');

if (import.meta.env.DEV && !import.meta.env.SSR) {
  import('@mocks/msw/browser')
    .then(async ({ worker }) => {
      await worker.start({ onUnhandledFrame: 'bypass' });
    })
    .catch((err: unknown) => {
      console.error(err);
    });
}
