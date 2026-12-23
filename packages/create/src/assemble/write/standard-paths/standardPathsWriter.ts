const SKILLS_ENTRY = "  {\n    path: 'plugins/linteljs/skills/linteljs/',\n    holds: 'standardSkills',\n  },\n";

// With no agent the plugin folder is not written, so the About page does not list it. Throws: a silent miss on a
// drifted entry would name a folder the project lacks.
export const standardPathsWriter = (text: string, agents: readonly string[]): string => {
  if (agents.length > 0) {
    return text;
  }

  if (!text.includes(SKILLS_ENTRY)) {
    throw new Error('standard.ts no longer lists plugins/linteljs/skills/linteljs/ as written');
  }

  return text.replace(SKILLS_ENTRY, '');
};
