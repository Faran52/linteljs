import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { cursorHooksWriter } from './cursorHooksWriter';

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

describe('cursorHooksWriter', () => {
  it('guards git before a command and warns after one, once for a workspace', () => {
    const files = cursorHooksWriter([projectOf('apps/web', ['cursor']), projectOf('apps/site', ['cursor'])]);
    const hooks = {
      version: 1,
      hooks: {
        beforeShellExecution: [
          { command: 'node plugins/linteljs/hooks/gitSafetyGuardHook.ts' },
        ],
        postToolUse: [
          {
            command: 'node plugins/linteljs/hooks/eslintFixWarningHook.ts',
            matcher: 'Shell',
          },
        ],
      },
    };

    expect(files).toStrictEqual([
      {
        path: '.cursor/hooks.json',
        content: `${JSON.stringify(hooks, null, 2)}\n`,
      },
    ]);
  });

  it('writes none where Cursor is not picked', () => {
    const files = cursorHooksWriter([projectOf('apps/web', ['codex'])]);

    expect(files).toStrictEqual([]);
  });
});
