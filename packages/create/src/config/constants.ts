import {
  type Framework,
  type PackageManager,
} from './types';

// Refused below rather than installed, so a downstream tool does not fail three stages later.
export const MANAGER_FLOORS: Record<PackageManager, string> = {
  pnpm: '10.26.0',
  npm: '9.6.5',
  yarn: '4.0.0',
  bun: '1.4.0',
};

// 22.18.0 is the first 22.x release that strips types by default, which the shipped scripts and hooks need.
// Of the project alone: every Node in `CREATE_NODE_RANGE` also runs the project it writes.
export const NODE_FLOOR = '22.18.0';

// `engines.node`, which `@inquirer/prompts` sets.
export const CREATE_NODE_RANGE = '^22.22.2 || ^24.15.0 || >=26';

export const MAX_PROJECTS = 20;

export const RUN_PREFIX: Record<PackageManager, string> = {
  pnpm: 'pnpm',
  npm: 'npm run',
  yarn: 'yarn',
  bun: 'bun run',
};

const REACT_GROUP = [
  '^react$',
  '^react-dom$',
  '^react/',
  '^react-',
  '^@react',
];
const VUE_GROUP = [
  '^vue$',
  '^vue-router$',
  '^pinia$',
  '^@vue/',
];

// Each framework's import group, sorted first; `src/types.test.ts` pins them to eslint-config's.
export const FRAMEWORK_GROUPS: Record<Framework, string[]> = {
  'react': REACT_GROUP,
  'next': [
    ...REACT_GROUP,
    '^next$',
    '^next/',
  ],
  'react-native': REACT_GROUP,
  'vue': VUE_GROUP,
  'nuxt': [
    ...VUE_GROUP,
    '^nuxt$',
    '^nuxt/',
    '^#',
  ],
  'svelte': [
    '^svelte$',
    '^svelte/',
    '^@sveltejs/',
    String.raw`^\$app/`,
    '^#lib(?:/|$)',
  ],
  'solid': [
    '^solid-js$',
    '^solid-js/',
    '^@solidjs/',
  ],
  'angular': [
    '^@angular/',
    '^rxjs$',
    '^rxjs/',
  ],
};
