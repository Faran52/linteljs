import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts'],
  // `neutral`: the default `node` platform names the output `.mjs`, which the package.json exports do not.
  platform: 'neutral',
  dts: true,
});
