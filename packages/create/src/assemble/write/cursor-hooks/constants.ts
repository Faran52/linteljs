import { HOOKS_DIR } from '../constants';

/**
 * Cursor also runs Claude Code's hooks, which answer under Cursor only on the event given here.
 * No banned-pattern or generated-file guard: Cursor documents no file path on the edit event that can
 * answer the agent. No commit gate: its afterShellExecution carries no exit status to record a check by.
 */
export const CURSOR_HOOKS = {
  version: 1,
  hooks: {
    beforeShellExecution: [
      { command: `node ${HOOKS_DIR}/gitSafetyGuardHook.ts` },
    ],
    postToolUse: [
      {
        command: `node ${HOOKS_DIR}/eslintFixWarningHook.ts`,
        matcher: 'Shell',
      },
    ],
  },
};
