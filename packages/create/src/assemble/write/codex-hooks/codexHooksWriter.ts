import { HOOKS_DIR } from '../constants';
import { type JsonFile, jsonFileOf } from '../utils/jsonFileUtils';
import { projectsWith, type RuleProject } from '../utils/ruleGroupUtils';

import { EDIT, SHELL } from './constants';

interface CodexCommand {
  type: 'command';
  command: string;
}

interface CodexHook {
  matcher: string;
  hooks: CodexCommand[];
}

// Codex runs a cached copy of the plugin, so each script is named from the plugin's own root.
const hookOf = (matcher: string, names: readonly string[]): CodexHook => {
  const hooks = names
    .map((name) => {
      const command: CodexCommand = {
        type: 'command',
        command: `node "\${CLAUDE_PLUGIN_ROOT}/hooks/${name}Hook.ts"`,
      };

      return command;
    });
  const hook: CodexHook = {
    matcher,
    hooks,
  };

  return hook;
};

// The file `.codex-plugin/plugin.json` names, since Codex refuses the `modules` of hooks.json. No commit gate: Codex
// does not support the gate's ask, and gives a command's output without its exit status.
export const codexHooksWriter = (projects: readonly RuleProject[]): JsonFile[] => {
  const picked = projectsWith(projects, 'codex');

  if (picked.length === 0) {
    const none: JsonFile[] = [];

    return none;
  }

  const hooks = {
    PreToolUse: [hookOf(SHELL, ['gitSafetyGuard', 'eslintFixWarning']), hookOf(EDIT, ['generatedFileGuard'])],
    PostToolUse: [hookOf(EDIT, ['bannedPatternGuard'])],
  };
  const files = [jsonFileOf(`${HOOKS_DIR}/codexHooks.json`, { hooks })];

  return files;
};
