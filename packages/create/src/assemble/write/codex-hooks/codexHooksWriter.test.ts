import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { codexHooksWriter } from './codexHooksWriter';

const projectOf = (dir: string, agents: string[]): RuleProject => {
  const project: RuleProject = {
    name: dir,
    dir,
    answers: {
      target: 'vite-react',
      agents,
    },
  };

  return project;
};

const commandOf = (script: string): object => {
  const command = {
    type: 'command',
    command: `node "\${CLAUDE_PLUGIN_ROOT}/hooks/${script}"`,
  };

  return command;
};

describe('codexHooksWriter', () => {
  it('wires the guards before a tool and the pattern check after an edit, once for a workspace', () => {
    const files = codexHooksWriter([projectOf('apps/web', ['codex']), projectOf('apps/site', ['codex'])]);
    const hooks = {
      hooks: {
        PreToolUse: [
          {
            matcher: 'Bash',
            hooks: [commandOf('gitSafetyGuardHook.ts'), commandOf('eslintFixWarningHook.ts')],
          },
          {
            matcher: 'Edit|Write|apply_patch',
            hooks: [commandOf('generatedFileGuardHook.ts')],
          },
        ],
        PostToolUse: [
          {
            matcher: 'Edit|Write|apply_patch',
            hooks: [commandOf('bannedPatternGuardHook.ts')],
          },
        ],
      },
    };

    expect(files).toStrictEqual([
      {
        path: 'plugins/linteljs/hooks/codexHooks.json',
        content: `${JSON.stringify(hooks, null, 2)}\n`,
      },
    ]);
  });

  it('writes none where Codex is not picked', () => {
    const files = codexHooksWriter([projectOf('apps/web', ['cursor'])]);

    expect(files).toStrictEqual([]);
  });
});
