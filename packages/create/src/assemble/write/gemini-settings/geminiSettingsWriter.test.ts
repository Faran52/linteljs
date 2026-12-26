import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { geminiSettingsWriter } from './geminiSettingsWriter';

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
    matcher,
    hooks: [
      {
        type: 'command',
        command: `node "$GEMINI_PROJECT_DIR/plugins/linteljs/hooks/${script}"`,
      },
    ],
  };

  return hook;
};

describe('geminiSettingsWriter', () => {
  it('names AGENTS.md beside the GEMINI.md read by default and wires our hooks, once for a workspace', () => {
    const files = geminiSettingsWriter([projectOf('apps/web', ['gemini-cli']), projectOf('apps/site', ['gemini-cli'])]);
    const settings = {
      context: { fileName: ['AGENTS.md', 'GEMINI.md'] },
      hooks: {
        BeforeTool: [
          hookOf('gitSafetyGuardHook.ts', 'run_shell_command'),
          hookOf('generatedFileGuardHook.ts', 'write_file|replace'),
        ],
        AfterTool: [
          hookOf('eslintFixWarningHook.ts', 'run_shell_command'),
          hookOf('bannedPatternGuardHook.ts', 'write_file|replace'),
        ],
      },
    };

    expect(files).toStrictEqual([
      {
        path: '.gemini/settings.json',
        content: `${JSON.stringify(settings, null, 2)}\n`,
      },
    ]);
  });

  it('writes none where Gemini CLI is not picked', () => {
    const files = geminiSettingsWriter([projectOf('apps/web', ['codex'])]);

    expect(files).toStrictEqual([]);
  });
});
