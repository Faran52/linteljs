import { defineConfig } from 'astro/config';

import { server } from './form';
import { integrations } from './hostedFramework';

export default defineConfig({
  ...server(),
  ...integrations(),
});
