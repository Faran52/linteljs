import node from '@astrojs/node';

export const server = () => {
  return {
    adapter: node({ mode: 'standalone' }),
  };
};
