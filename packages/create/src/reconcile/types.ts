import { type Content } from '@utils/contentUtils';

import { type Share } from '@assemble/utils/shareUtils';

// With no kind the run asks before it replaces the file, as it does for a path no entry matches.
interface AskedPolicyEntry {
  readonly pattern: string;
  readonly kind?: undefined;
}

interface PlainPolicyEntry {
  readonly pattern: string;
  readonly kind: 'owned' | 'birth-only';
}

interface MergedPolicyEntry {
  readonly pattern: string;
  readonly kind: 'merged';
  readonly merge: Merge;
}

export type PolicyEntry = AskedPolicyEntry | PlainPolicyEntry | MergedPolicyEntry;

// What each Tree path holds on disk, null where the file is absent, and what each file of ours found there does.
export type World = ReadonlyMap<string, Content | null>;

// The path names the file in an error. Null where it cannot keep the project's part: the run asks, as for a file no
// entry matches.
export type Merge = (world: string, tree: string, path: string) => string | null;

// The text without our entries: as it was where none is ours, null where nothing else is left.
export type Strip = (world: string, path: string) => string | null;

export interface StripEntry {
  readonly path: string;
  readonly strip: Strip;
}

export interface WrittenChange {
  readonly kind: 'create' | 'update' | 'conflict';
  readonly path: string;
  readonly content: Content;
  readonly needsApproval: boolean;
  // The file a conflict moves aside, where that is not the one at `path`.
  readonly replaces?: string;
}

export interface Removal {
  readonly kind: 'remove';
  readonly path: string;
  readonly needsApproval: false;
}

export type Change = WrittenChange | Removal;

// A range as a file holds it.
export interface RangeEntry {
  // The keys down to it.
  readonly keys: readonly string[];
  readonly range: string;
  // Where another range goes in the text, inside the quotes.
  readonly start: number;
  readonly end: number;
}

export interface RangeMove {
  readonly name: string;
  // The catalog that holds it.
  readonly at?: string;
  // Absent for a dependency the project lacks.
  readonly from?: string;
  readonly to: string;
}

// What a sync may change: linteljs's own packages, and the peers its lint config needs.
export interface DependencyMoves {
  readonly upgrades: readonly RangeMove[];
  readonly peers: readonly RangeMove[];
}

// An ESLint config found in a project's dir, in any spelling ESLint loads.
export interface LintConfig {
  readonly path: string;
  readonly text: string;
}

export interface CompiledConfig {
  readonly text: string;
  readonly config: Share;
  // Its compiler options with those it inherits, a package's among them, and `outDir` from the project root.
  readonly options: Share;
  // Whether every config it extends could be read.
  readonly isWhole: boolean;
}

// What a project on TypeScript 5 compiles.
export interface Compiled {
  readonly configs: ReadonlyMap<string, CompiledConfig>;
  // Its source by path.
  readonly sources: ReadonlyMap<string, string>;
  // Whether it installs a package of types.
  readonly hasTypes: boolean;
}

// The project's own tsconfig files by path, the alias folders of ours it has, and what its TypeScript reads.
export interface Tsconfigs {
  readonly texts: ReadonlyMap<string, string>;
  readonly folders: ReadonlySet<string>;
  // What TypeScript reads under a root config with files of its own, and null where that or a config is not known.
  readonly listed: readonly string[] | null;
  // The text of its tsconfig.build.json.
  readonly build: string | null;
}
