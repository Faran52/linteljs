export const SOURCE_FOLDER = 'src';

export const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|astro|css|svelte|vue)$/u;

// A declaration, a tool's config, and any file or folder whose name starts with a dot.
export const NOT_SOURCE = /\.d\.[cm]?ts$|\.config\.[^/]+$|(?:^|\/)\./u;

// Folders at the root that hold the project's tests, tools, assets and output rather than its source.
export const OTHER_FOLDERS: readonly string[] = [
  '__mocks__',
  '__tests__',
  'build',
  'coverage',
  'cypress',
  'dist',
  'e2e',
  'node_modules',
  'out',
  'public',
  'scripts',
  'static',
  'test',
  'tests',
];

export const PLUGINS_FOLDER = 'plugins/';

export const LINTELJS_PLUGIN = 'plugins/linteljs/';

export const GATED_CONFIGS: readonly string[] = ['jest.config.*', 'vitest.config.*'];

export const CODE = /\.(?:[cm]?[jt]sx?|svelte|vue)$/u;

export const STYLED = /\.(?:css|svelte|vue)$/u;

// The one spelling every gate's glob starts with.
export const SOURCE_GLOB = 'src/**/*.';
