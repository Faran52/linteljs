import { HOOKS_DIR } from '../constants';
import { type JsonFile, jsonFileOf } from '../utils/jsonFileUtils';
import { projectsWith, type RuleProject } from '../utils/ruleGroupUtils';

import { EDIT, SHELL } from './constants';

interface CopilotHook {
  type: 'command';
  matcher: string;
  command: string;
  cwd: '.';
}

// `command`: the line is the same in both shells. `cwd` is relative to the repository root.
const hookOf = (name: string, matcher: string): CopilotHook => {
  const hook: CopilotHook = {
    type: 'command',
    matcher,
    command: `node ${HOOKS_DIR}/${name}Hook.ts`,
    cwd: '.',
  };

  return hook;
};

// No commit gate: Copilot reports a shell tool as a success whatever its exit status.
export const copilotHooksWriter = (projects: readonly RuleProject[]): JsonFile[] => {
  const picked = projectsWith(projects, 'copilot');

  if (picked.length === 0) {
    const none: JsonFile[] = [];

    return none;
  }

  const hooks = {
    preToolUse: [hookOf('gitSafetyGuard', SHELL), hookOf('generatedFileGuard', EDIT)],
    postToolUse: [hookOf('eslintFixWarning', SHELL), hookOf('bannedPatternGuard', EDIT)],
  };
  const files = [jsonFileOf('.github/hooks/linteljs.json', {
    version: 1,
    hooks,
  })];

  return files;
};
