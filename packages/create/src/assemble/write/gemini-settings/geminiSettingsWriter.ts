import { HOOKS_DIR } from '../constants';
import { type JsonFile, jsonFileOf } from '../utils/jsonFileUtils';
import { projectsWith, type RuleProject } from '../utils/ruleGroupUtils';

import { EDIT, SHELL } from './constants';

interface GeminiCommand {
  type: 'command';
  command: string;
}

interface GeminiHook {
  matcher: string;
  hooks: [GeminiCommand];
}

const hookOf = (name: string, matcher: string): GeminiHook => {
  const hook: GeminiHook = {
    matcher,
    hooks: [
      {
        type: 'command',
        command: `node "$GEMINI_PROJECT_DIR/${HOOKS_DIR}/${name}Hook.ts"`,
      },
    ],
  };

  return hook;
};

// One for the workspace: Gemini CLI looks for the same names in every folder below it.
export const geminiSettingsWriter = (projects: readonly RuleProject[]): JsonFile[] => {
  const picked = projectsWith(projects, 'gemini-cli');

  if (picked.length === 0) {
    const none: JsonFile[] = [];

    return none;
  }

  const settings = {
    // Gemini CLI reads GEMINI.md alone until it is told otherwise; that stays listed, so a project's own still loads.
    context: {
      fileName: ['AGENTS.md', 'GEMINI.md'],
    },
    // No commit gate: the AfterTool payload documents no exit status to record a check by.
    hooks: {
      BeforeTool: [hookOf('gitSafetyGuard', SHELL), hookOf('generatedFileGuard', EDIT)],
      AfterTool: [hookOf('eslintFixWarning', SHELL), hookOf('bannedPatternGuard', EDIT)],
    },
  };
  const files = [jsonFileOf('.gemini/settings.json', settings)];

  return files;
};
