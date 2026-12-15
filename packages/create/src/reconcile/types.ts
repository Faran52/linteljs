interface PlainPolicyEntry {
  readonly pattern: string;
  readonly kind: 'owned' | 'ask-backup' | 'birth-only';
}

interface MergedPolicyEntry {
  readonly pattern: string;
  readonly kind: 'merged';
  readonly merge: Merge;
}

export type PolicyEntry = PlainPolicyEntry | MergedPolicyEntry;

// Each Tree path's text on disk, null where the file is absent, and the text of each file of ours found there.
export type World = ReadonlyMap<string, string | null>;

// The path names the file in an error.
export type Merge = (world: string, tree: string, path: string) => string;

export interface WrittenChange {
  readonly kind: 'create' | 'update' | 'conflict';
  readonly path: string;
  readonly content: string;
  readonly needsApproval: boolean;
}

export interface Removal {
  readonly kind: 'remove';
  readonly path: string;
  readonly needsApproval: false;
}

export type Change = WrittenChange | Removal;
