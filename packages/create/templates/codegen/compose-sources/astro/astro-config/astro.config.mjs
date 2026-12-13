import { defineConfig } from 'astro/config';

import { integrations } from './hostedFramework';

export default defineConfig({
  ...integrations(),
});
