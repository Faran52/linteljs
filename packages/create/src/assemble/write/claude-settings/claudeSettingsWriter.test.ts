import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { claudeSettingsWriter } from './claudeSettingsWriter';

const projectOf = (dir: string, agents: string[], plugins: string[]): RuleProject => {
  const project: RuleProject = {
    name: dir,
    dir,
    answers: {
      target: 'vite-react',
      agents,
      plugins,
    },
  };

  return project;
};

const gitHubOf = (repo: string): object => {
  const marketplace = {
    source: {
      source: 'github',
      repo,
    },
  };

  return marketplace;
};

const settingsOf = (enabledPlugins: object, extraKnownMarketplaces: object): string => {
  const settings = {
    includeCoAuthoredBy: false,
    statusLine: {
      type: 'command',
      command: 'node "${CLAUDE_PROJECT_DIR}/plugins/linteljs/hooks/mainStatusLineHook.ts"',
      refreshInterval: 5,
    },
    subagentStatusLine: {
      type: 'command',
      command: 'node "${CLAUDE_PROJECT_DIR}/plugins/linteljs/hooks/subagentStatusLineHook.ts"',
    },
    enabledPlugins,
    extraKnownMarketplaces,
  };

  return `${JSON.stringify(settings, null, 2)}\n`;
};

describe('claudeSettingsWriter', () => {
  it('wires the status lines and enables our plugin alone', () => {
    const files = claudeSettingsWriter([projectOf('apps/web', ['claude-code'], [])]);
    const content = settingsOf({ 'linteljs@linteljs': true }, { linteljs: gitHubOf('Faran52/linteljs') });

    expect(files).toStrictEqual([
      {
        path: '.claude/settings.json',
        content,
      },
    ]);
  });

  it('enables each picked plugin, its marketplace named once', () => {
    const files = claudeSettingsWriter([
      projectOf('apps/web', ['claude-code'], ['frontend-design', 'context7']),
      projectOf('apps/site', ['claude-code'], ['ponytail', 'context7']),
    ]);
    const content = settingsOf({
      'linteljs@linteljs': true,
      'ponytail@ponytail': true,
      'context7@claude-plugins-official': true,
      'frontend-design@claude-plugins-official': true,
    }, {
      'linteljs': gitHubOf('Faran52/linteljs'),
      'ponytail': gitHubOf('DietrichGebert/ponytail'),
      'claude-plugins-official': gitHubOf('anthropics/claude-plugins-official'),
    });

    expect(files).toStrictEqual([
      {
        path: '.claude/settings.json',
        content,
      },
    ]);
  });

  it('leaves out a plugin nobody picked', () => {
    const files = claudeSettingsWriter([projectOf('apps/web', ['claude-code'], ['ponytail'])]);
    const content = settingsOf({
      'linteljs@linteljs': true,
      'ponytail@ponytail': true,
    }, {
      linteljs: gitHubOf('Faran52/linteljs'),
      ponytail: gitHubOf('DietrichGebert/ponytail'),
    });

    expect(files).toStrictEqual([
      {
        path: '.claude/settings.json',
        content,
      },
    ]);
  });

  it('writes none where Claude Code is not picked', () => {
    const files = claudeSettingsWriter([projectOf('apps/web', ['codex'], ['context7'])]);

    expect(files).toStrictEqual([]);
  });
});
