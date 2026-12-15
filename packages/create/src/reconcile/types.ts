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

// Each Tree path's text on disk, null where the file is absent.
export type World = ReadonlyMap<string, string | null>;

export type Merge = (world: string, tree: string) => string;

export interface Change {
  readonly kind: 'create' | 'update' | 'conflict';
  readonly path: string;
  readonly content: string;
  readonly needsApproval: boolean;
}
