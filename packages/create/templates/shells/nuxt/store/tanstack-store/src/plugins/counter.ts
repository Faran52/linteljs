import { storeProvider } from '@lib/providers/store/storeProvider';

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(storeProvider);
});
