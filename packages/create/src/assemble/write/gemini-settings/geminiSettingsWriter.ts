import { projectsWith, type RuleProject } from '../utils/ruleGroupUtils';

export interface GeminiSettings {
  path: string;
  content: string;
}

// Gemini CLI reads GEMINI.md alone until it is told otherwise; that stays listed, so a project's own still loads.
const SETTINGS = {
  context: {
    fileName: ['AGENTS.md', 'GEMINI.md'],
  },
};

// One for the workspace: Gemini CLI looks for the same names in every folder below it.
export const geminiSettingsWriter = (projects: readonly RuleProject[]): GeminiSettings[] => {
  const picked = projectsWith(projects, 'gemini-cli');

  if (picked.length === 0) {
    const none: GeminiSettings[] = [];

    return none;
  }

  const files: GeminiSettings[] = [
    {
      path: '.gemini/settings.json',
      content: `${JSON.stringify(SETTINGS, null, 2)}\n`,
    },
  ];

  return files;
};
