import svelte from '@astrojs/svelte';

export const integrations = () => {
  return {
    integrations: [svelte()],
  };
};
