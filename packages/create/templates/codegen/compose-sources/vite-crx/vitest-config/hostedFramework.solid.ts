export const conditions = () => {
  return { resolve: { conditions: ['development', 'browser'] } };
};

export const include = 'src/**/*.{ts,tsx,mts,js,jsx,mjs}';
