import { type JsonFile, jsonFileOf } from '../utils/jsonFileUtils';
import { projectsWith, type RuleProject } from '../utils/ruleGroupUtils';

import { CURSOR_HOOKS } from './constants';

export const cursorHooksWriter = (projects: readonly RuleProject[]): JsonFile[] => {
  const picked = projectsWith(projects, 'cursor');
  const files = picked.length === 0 ? [] : [jsonFileOf('.cursor/hooks.json', CURSOR_HOOKS)];

  return files;
};
