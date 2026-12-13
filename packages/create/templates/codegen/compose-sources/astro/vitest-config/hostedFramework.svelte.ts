import 'vitest/config';

import type { getViteConfig } from 'astro/config';

export const conditions = () => {
  return { resolve: { conditions: ['browser'] } };
};

export const inline = () => {
  return {};
};

export const include = 'src/**/*.{ts,tsx,mts,js,jsx,mjs,svelte}';

export const exported = (config: ReturnType<typeof getViteConfig>) => {
  return config;
};
