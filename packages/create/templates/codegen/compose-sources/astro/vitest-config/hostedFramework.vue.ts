import 'vitest/config';

import type { getViteConfig } from 'astro/config';

export const conditions = () => {
  return {};
};

export const inline = () => {
  return {};
};

export const include = 'src/**/*.{ts,tsx,mts,js,jsx,mjs,vue}';

export const exported = (config: ReturnType<typeof getViteConfig>) => {
  return config;
};
