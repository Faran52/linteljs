import { defineConfig } from 'tsdown';

export default defineConfig({
  // Keyed so the bin is named for its command; rolldown carries the source's hashbang into it.
  entry: { 'create-linteljs': 'bin/createLinteljs.ts' },
  // ESM only: npx runs the bin, nothing imports it.
  format: ['esm'],
  clean: true,
  treeshake: true,
  platform: 'node',
  sourcemap: false,
  // The `engines.node` floor.
  target: 'node22',
});
