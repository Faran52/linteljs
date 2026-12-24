export interface PackageNeed {
  // What needs it, as the user reads it.
  readonly by: string;
  readonly name: string;
  readonly version: string;
  // It runs below that version, and not from it on.
  readonly isCeiling?: boolean;
}

export const EXISTING_MONOREPO = '--existing runs in a single repo, and linteljs.config.json here records a monorepo: '
  + 'sync updates it, and --add writes one more project.';

export const EXISTING_NEEDS_TARGET = '--existing never guesses a framework: name yours with --target.';

export const EXISTING_WORKSPACE = '--existing runs in a single repo, and the package.json or pnpm-workspace.yaml here '
  + 'lists workspace packages: run it in one that stands alone.';

// The gate fails on another version of these, whatever the answers.
export const GATE_NEEDS: readonly PackageNeed[] = [
  {
    by: 'the lint config',
    name: 'eslint',
    version: '10.0',
  },
  {
    by: 'the lint config',
    name: 'typescript',
    version: '6.1',
    isCeiling: true,
  },
  // `erasableSyntaxOnly`.
  {
    by: 'tsconfig.json',
    name: 'typescript',
    version: '5.8',
  },
];

// The `peerDependencies` of what a run may add, where they shut out an older major.
export const PEER_NEEDS: readonly PackageNeed[] = [
  {
    by: '@angular/build',
    name: '@angular/core',
    version: '22.0',
  },
  {
    by: '@angular/build',
    name: 'typescript',
    version: '6.0',
  },
  {
    by: '@astrojs/node',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@astrojs/react',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@astrojs/solid-js',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@astrojs/svelte',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@astrojs/vue',
    name: 'astro',
    version: '7.0',
  },
  {
    by: '@react-router/dev',
    name: 'react-router',
    version: '8.5',
  },
  {
    by: '@react-router/dev',
    name: 'vite',
    version: '7.0',
  },
  {
    by: '@solidjs/vite-plugin',
    name: 'solid-js',
    version: '2.0',
  },
  {
    by: '@solidjs/vite-plugin',
    name: 'vite',
    version: '8.0',
  },
  {
    by: '@sveltejs/vite-plugin-svelte',
    name: 'vite',
    version: '8.0',
  },
  {
    by: '@vitejs/plugin-react',
    name: 'vite',
    version: '8.0',
  },
  {
    by: '@vitest/eslint-plugin',
    name: 'typescript',
    version: '6.0',
  },
  {
    by: 'eslint-plugin-better-tailwindcss',
    name: 'tailwindcss',
    version: '3.3',
  },
  {
    by: 'msw',
    name: 'typescript',
    version: '5.9',
  },
  {
    by: 'react-router',
    name: 'react',
    version: '19.2',
  },
  {
    by: 'stylelint-config-standard',
    name: 'stylelint',
    version: '18.0',
  },
  {
    by: 'typescript',
    name: '@angular/build',
    version: '22.0',
  },
  {
    by: 'vite',
    name: '@sveltejs/vite-plugin-svelte',
    version: '7.0',
  },
  {
    by: 'vite',
    name: '@vitejs/plugin-react',
    version: '5.2',
  },
  {
    by: 'vite',
    name: '@vitejs/plugin-vue',
    version: '6.0',
  },
  {
    by: 'vitest',
    name: 'vite',
    version: '6.4',
  },
];

export const PLAYWRIGHT_CONFIG = 'playwright.config.ts';

export const PLAYWRIGHT_SPEC = /^e2e\/.*\.e2e\.ts$/u;

export const SERVER_SCRIPT = /node --run (?<script>[\w:-]+)/gu;

export const SERVED_PORT = /localhost:(?<port>\d+)/u;

export const SCRIPT_PORT = /(?:--port|-p|\bPORT)[= ](?<port>\d+)/u;

export const PLAYWRIGHT_NO_SPEC = `${PLAYWRIGHT_CONFIG} runs the specs in e2e/ whose name ends in .e2e.ts, and there `
  + 'is none: add one, such as e2e/home.e2e.ts. The e2e script fails until then.';

export const ANOTHER_PORT = `${PLAYWRIGHT_CONFIG} opens another: change its BASE_URL line.`;
