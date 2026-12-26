import { omit, pick } from 'es-toolkit';

import {
  CONFIG_SCHEMA_URL,
  CURRENT_SCHEMA_VERSION,
  WORKSPACE_KEYS,
} from '../constants';

import type { JsonValue } from './readUtils';

type FlatConfig = Partial<Record<string, JsonValue>>;

export type ConfigEntry = readonly [FlatConfig, string];

const projectConfigOf = ([flat, name]: ConfigEntry): FlatConfig => {
  const named = { name, ...omit(flat, WORKSPACE_KEYS) };

  return named;
};

// A v2 config: the first project's workspace answers on top, then each project's name, which is also its directory,
// and its flat answers.
export const workspaceConfigOf = (entries: readonly [ConfigEntry, ...ConfigEntry[]]): FlatConfig => {
  const [[workspace]] = entries;
  const body: FlatConfig = {
    $schema: CONFIG_SCHEMA_URL,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    ...pick(workspace, WORKSPACE_KEYS),
    projects: entries.map(projectConfigOf),
  };

  return body;
};

export const isWorkspaceKey = (key: string): boolean => {
  return WORKSPACE_KEYS
    .some((workspaceKey) => {
      return workspaceKey === key;
    });
};
