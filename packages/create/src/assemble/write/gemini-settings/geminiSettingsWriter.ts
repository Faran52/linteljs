import { type JsonFile, jsonFileOf } from '../utils/jsonFileUtils';
import { projectsWith, type RuleProject } from '../utils/ruleGroupUtils';

// Gemini CLI reads GEMINI.md alone until it is told otherwise; that stays listed, so a project's own still loads.
const SETTINGS = {
  context: {
    fileName: ['AGENTS.md', 'GEMINI.md'],
  },
};

// One for the workspace: Gemini CLI looks for the same names in every folder below it.
export const geminiSettingsWriter = (projects: readonly RuleProject[]): JsonFile[] => {
  const picked = projectsWith(projects, 'gemini-cli');

  if (picked.length === 0) {
    const none: JsonFile[] = [];

    return none;
  }

  const files = [jsonFileOf('.gemini/settings.json', SETTINGS)];

  return files;
};
