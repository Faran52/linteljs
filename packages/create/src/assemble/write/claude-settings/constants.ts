import { type Plugin } from '@config/vocabulary';

// What we set under no name of ours.
export const UNNAMED_SETTINGS = {
  // Claude Code appends `Co-Authored-By` by default, and the generated rules ban rewriting a commit.
  includeCoAuthoredBy: false,
};

// The marketplace each third-party plugin comes from.
export const PLUGIN_MARKETPLACES: Record<Plugin, string> = {
  'ponytail': 'ponytail',
  'context7': 'claude-plugins-official',
  'frontend-design': 'claude-plugins-official',
};

export const MARKETPLACE_REPOS = new Map([
  // From GitHub, not the project's own copy: Claude Code keeps one marketplace per name for the whole machine,
  // so a folder source would load the first project's copy in every LintelJS project.
  ['linteljs', 'Faran52/linteljs'],
  ['ponytail', 'DietrichGebert/ponytail'],
  ['claude-plugins-official', 'anthropics/claude-plugins-official'],
]);
