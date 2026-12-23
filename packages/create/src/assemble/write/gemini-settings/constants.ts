// The tools each Gemini CLI hook runs on: the shell, and both ways a file is written.
export const SHELL = 'run_shell_command';

export const EDIT = 'write_file|replace';

// Gemini CLI reads GEMINI.md alone until it is told otherwise; that stays listed, so a project's own still loads.
export const CONTEXT = {
  fileName: ['AGENTS.md', 'GEMINI.md'],
};
