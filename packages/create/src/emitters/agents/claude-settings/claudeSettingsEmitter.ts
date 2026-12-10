import {
  type Answers,
  type Artifact,
  type Plugin,
} from '@config/types';

import { copied, merged } from '../../utils/artifactUtils';

import { mergeClaudeSettings, type StatusLine } from './utils/mergeUtils';

// A plugin cannot set `statusLine`, so both badges are wired here, from the plugin the project carries.
const statusLineOf = (script: string): StatusLine => {
  const statusLine: StatusLine = {
    type: 'command',
    command: `node "\${CLAUDE_PROJECT_DIR}/plugins/linteljs/hooks/${script}"`,
  };

  return statusLine;
};

export const emitClaudeSettings = (plugins: Plugin[]): string => {
  const usesOfficialMarketplace = plugins.includes('context7')
    || plugins.includes('frontend-design');
  const settings = {
    // Every current agent appends `Co-Authored-By` by default, and the generated rules ban rewriting a commit.
    includeCoAuthoredBy: false,
    statusLine: {
      ...statusLineOf('mainStatusLineHook.ts'),
      refreshInterval: 5,
    },
    subagentStatusLine: statusLineOf('subagentStatusLineHook.ts'),
    enabledPlugins: {
      'linteljs@linteljs': true,
      ...(plugins.includes('ponytail') ? { 'ponytail@ponytail': true } : {}),
      ...(plugins.includes('context7')
        ? { 'context7@claude-plugins-official': true }
        : {}),
      ...(plugins.includes('frontend-design')
        ? { 'frontend-design@claude-plugins-official': true }
        : {}),
    },
    extraKnownMarketplaces: {
      // From GitHub, not the project's own copy: Claude Code keeps one marketplace per name for the whole machine,
      // so a folder source would load the first project's copy in every LintelJS project.
      linteljs: {
        source: {
          source: 'github',
          repo: 'Faran52/linteljs',
        },
      },
      ...(plugins.includes('ponytail')
        ? {
            ponytail: {
              source: {
                source: 'github',
                repo: 'DietrichGebert/ponytail',
              },
            },
          }
        : {}),
      ...(usesOfficialMarketplace
        ? {
            'claude-plugins-official': {
              source: {
                source: 'github',
                repo: 'anthropics/claude-plugins-official',
              },
            },
          }
        : {}),
    },
  };

  return `${JSON.stringify(settings, null, 2)}\n`;
};

export const claudeSettingsEmitter = (answers: Answers): Artifact[] => {
  if (!answers.agents.includes('claude-code')) {
    return [];
  }

  const artifacts: Artifact[] = [
    merged('standard', '.claude/settings.json', (current) => {
      const settings = emitClaudeSettings(answers.plugins);

      return mergeClaudeSettings(settings, current);
    }),
    copied('plugins/linteljs/.claude-plugin/plugin.json'),
    copied('plugins/linteljs/hooks/hooks.json'),
    copied('plugins/linteljs/hooks/checkBand.tsx'),
    copied('plugins/linteljs/hooks/contextCeiling.tsx'),
    copied('plugins/linteljs/hooks/register.tsx'),
    copied('plugins/linteljs/hooks/toolGuards.tsx'),
    copied('plugins/linteljs/types/index.d.ts'),
  ];

  return artifacts;
};
