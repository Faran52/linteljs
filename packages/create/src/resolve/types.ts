import { type Host } from '@config/types';
import { type Layout, type PackageManager } from '@config/vocabulary';

import { type Answered } from '@choices/read/manifest/manifestReader';

export type StepId = 'git-init' | 'install' | 'fix';

export interface Step {
  readonly id: StepId;
  readonly needs: readonly StepId[];
}

export interface RawAnswers {
  readonly directory: string;
  readonly answered: Answered;
  readonly host: Host;
  readonly install: boolean;
}

export interface PlannedProject {
  readonly name: string;
  readonly dir: string;
  readonly shell: string;
  readonly answers: Answered;
}

export interface PlannedWorkspace {
  readonly name: string;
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
