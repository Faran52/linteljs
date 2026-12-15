export type PolicyKind = 'owned' | 'merged' | 'ask-backup' | 'birth-only';

export interface PolicyEntry {
  readonly pattern: string;
  readonly kind: PolicyKind;
}

// Each Tree path's text on disk, null where the file is absent.
export type World = ReadonlyMap<string, string | null>;

export type Merge = (world: string, tree: string) => string;

export interface Change {
  readonly kind: 'create' | 'update' | 'conflict';
  readonly path: string;
  readonly content: string;
  readonly needsApproval: boolean;
}
