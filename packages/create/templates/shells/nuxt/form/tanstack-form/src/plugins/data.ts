import { installProviders } from '@lib/providers/installProviders';

export default defineNuxtPlugin((nuxtApp) => {
  installProviders(nuxtApp.vueApp);
});
