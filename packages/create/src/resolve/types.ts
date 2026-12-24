import { type Host } from '@config/types';
import { type Layout, type PackageManager } from '@config/vocabulary';

import { type Answered } from '@choices/read/manifest/manifestReader';

export type StepId = 'git-init' | 'install' | 'fix';

export interface Step {
  readonly id: StepId;
  readonly needs: readonly StepId[];
}

// Unnamed, it takes the directory's name.
export interface RawProject {
  readonly name?: string;
  readonly answered: Answered;
}

// Every project's answers carry the workspace's.
export type RawProjects = readonly [RawProject, ...RawProject[]];

export interface RawAnswers {
  readonly directory: string;
  // The npm name given or recorded, since a clone may sit in any directory; the directory's by default.
  readonly workspaceName?: string;
  readonly projects: RawProjects;
  readonly host: Host;
  readonly install?: boolean;
}

export interface PlannedProject {
  readonly name: string;
  readonly dir: string;
  readonly shell: string;
  readonly answers: Answered;
}

export interface PlannedWorkspace {
  readonly name: string;
  // As given, so a scope reaches package.json, which the directory and the titles drop.
  readonly packageName: string;
  readonly layout: Layout;
  readonly packageManager: PackageManager;
  readonly packageManagerVersion: string;
  readonly nodeVersion: string;
}

export interface Plan {
  readonly workspace: PlannedWorkspace;
  readonly projects: readonly [PlannedProject, ...PlannedProject[]];
  readonly steps: readonly Step[];
}
