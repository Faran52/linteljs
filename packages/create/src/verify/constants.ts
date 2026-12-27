import { type Content } from '@utils/contentUtils';

import { type Share } from '@assemble/utils/shareUtils';

// One file placed in the tree, with the template that wrote it, so a second writer of a path stays visible.
export interface TreeWrite {
  readonly path: string;
  readonly content: Content;
  readonly source: string;
}

// One picked folder's share.json, named by the folder it came from.
export interface TreeShare {
  readonly source: string;
  readonly share: Readonly<Share>;
}

// The shares one project read, and its dir in the tree, where their relative paths start.
export interface TreeProject {
  readonly dir: string;
  readonly shares: readonly TreeShare[];
}

// What compose hands verify: every write in order, never collapsed by path, and every project it holds.
export interface Tree {
  readonly writes: readonly TreeWrite[];
  readonly projects: readonly TreeProject[];
}

export type CheckId =
  | 'missing-export'
  | 'missing-file'
  | 'name-token'
  | 'path-collision'
  | 'share-clash'
  | 'unresolved-import';

export interface Finding {
  readonly check: CheckId;
  readonly path: string;
  readonly detail: string;
}

// A plain file's stand-in for the project name, replaced in every write.
export const NAME_TOKEN = 'linteljs-project-name';

// The root's scripts folder, which a project's files name from its own directory.
export const SCRIPTS_TOKEN = 'linteljs-root-scripts';

export const CODE_FILE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/u;

// The spellings TypeScript tries after a bare path; a `.vue`, `.svelte` or `.astro` import names its extension.
export const EXTENSIONS = [
  '.ts',
  '.tsx',
  '.d.ts',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
];
