import vue from '@astrojs/vue';

export const integrations = () => {
  return {
    integrations: [vue()],
  };
};
