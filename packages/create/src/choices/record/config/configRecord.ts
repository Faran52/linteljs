import { omit } from 'es-toolkit';

import {
  type ConfigEntry,
  parseLinteljsConfig,
  type ShellOffers,
  workspaceConfigOf,
} from '@answers';
import { type Plan, type PlannedProject } from '@resolve/types';

import type { Answers } from '@config/types';

const entryOf = (workspace: Plan['workspace'], { name, answers }: PlannedProject): ConfigEntry => {
  // The workspace names only name the root package; the record keeps each project's own.
  const flat = {
    ...omit(workspace, [
      'name',
      'packageName',
      'isMonorepo',
    ]),
    ...answers,
  };

  const entry: ConfigEntry = [flat, name];

  return entry;
};

// The text is read back once so a record the reader refuses is never written.
export const configRecord = (plan: Plan, offersOf: (target: Answers['target']) => ShellOffers): string => {
  const [first, ...rest] = plan.projects;
  const others = rest
    .map((project) => {
      return entryOf(plan.workspace, project);
    });
  const config = workspaceConfigOf([entryOf(plan.workspace, first), ...others]);
  const text = `${JSON.stringify(config, null, 2)}\n`;

  parseLinteljsConfig(text, offersOf);

  return text;
};
