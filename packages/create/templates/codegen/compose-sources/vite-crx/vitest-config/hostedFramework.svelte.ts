export const conditions = () => {
  return { resolve: { conditions: ['browser'] } };
};

export const include = 'src/**/*.{ts,tsx,mts,js,jsx,mjs,svelte}';
