import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { copilotHooksWriter } from './copilotHooksWriter';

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

const hookOf = (script: string, matcher: string): object => {
  const hook = {
    type: 'command',
    matcher,
    command: `node plugins/linteljs/hooks/${script}`,
    cwd: '.',
  };

  return hook;
};

describe('copilotHooksWriter', () => {
  it('wires the two guards before a tool and the two checks after it, once for a workspace', () => {
    const files = copilotHooksWriter([projectOf('apps/web', ['copilot']), projectOf('apps/site', ['copilot'])]);
    const hooks = {
      version: 1,
      hooks: {
        preToolUse: [
          hookOf('gitSafetyGuardHook.ts', 'bash|powershell'),
          hookOf('generatedFileGuardHook.ts', 'edit|create|str_replace_editor|apply_patch'),
        ],
        postToolUse: [
          hookOf('eslintFixWarningHook.ts', 'bash|powershell'),
          hookOf('bannedPatternGuardHook.ts', 'edit|create|str_replace_editor|apply_patch'),
        ],
      },
    };

    expect(files).toStrictEqual([
      {
        path: '.github/hooks/linteljs.json',
        content: `${JSON.stringify(hooks, null, 2)}\n`,
      },
    ]);
  });

  it('writes none where Copilot is not picked', () => {
    const files = copilotHooksWriter([projectOf('apps/web', ['codex'])]);

    expect(files).toStrictEqual([]);
  });
});
