import { keysOf } from '@utils/objectUtils';

import { HOOKS_DIR } from '../constants';
import { type JsonFile, jsonFileOf } from '../utils/jsonFileUtils';
import {
  picksOf,
  projectsWith,
  type RuleProject,
} from '../utils/ruleGroupUtils';

import { MARKETPLACE_REPOS, PLUGIN_MARKETPLACES } from './constants';

interface StatusLine {
  type: 'command';
  command: string;
}

// A plugin cannot set `statusLine`, so both badges are wired here, from the plugin the project carries.
const statusLineOf = (script: string): StatusLine => {
  const statusLine: StatusLine = {
    type: 'command',
    command: `node "\${CLAUDE_PROJECT_DIR}/${HOOKS_DIR}/${script}"`,
  };

  return statusLine;
};

const enabledOf = (projects: readonly RuleProject[]): [string, string][] => {
  const picked = projects
    .flatMap(({ answers }) => {
      return picksOf(answers, 'plugins');
    });
  const thirdParty = keysOf(PLUGIN_MARKETPLACES)
    .filter((plugin) => {
      return picked.includes(plugin);
    })
    .map((plugin) => {
      const entry: [string, string] = [plugin, PLUGIN_MARKETPLACES[plugin]];

      return entry;
    });
  const enabled: [string, string][] = [['linteljs', 'linteljs'], ...thirdParty];

  return enabled;
};

// One for the workspace, which Claude Code opens at its root.
export const claudeSettingsWriter = (projects: readonly RuleProject[]): JsonFile[] => {
  const picked = projectsWith(projects, 'claude-code');

  if (picked.length === 0) {
    const none: JsonFile[] = [];

    return none;
  }

  const enabled = enabledOf(picked);
  const enabledPlugins = enabled
    .map(([plugin, marketplace]) => {
      const entry: [string, boolean] = [`${plugin}@${marketplace}`, true];

      return entry;
    });
  const marketplaces = new Set(enabled
    .map(([, marketplace]) => {
      return marketplace;
    }));
  const extraKnownMarketplaces = [...MARKETPLACE_REPOS]
    .filter(([name]) => {
      return marketplaces.has(name);
    })
    .map(([name, repo]) => {
      const source = {
        source: 'github',
        repo,
      };
      const entry: [string, object] = [name, { source }];

      return entry;
    });
  const settings = {
    // Claude Code appends `Co-Authored-By` by default, and the generated rules ban rewriting a commit.
    includeCoAuthoredBy: false,
    statusLine: {
      ...statusLineOf('mainStatusLineHook.ts'),
      refreshInterval: 5,
    },
    subagentStatusLine: statusLineOf('subagentStatusLineHook.ts'),
    enabledPlugins: Object.fromEntries(enabledPlugins),
    extraKnownMarketplaces: Object.fromEntries(extraKnownMarketplaces),
  };
  const files = [jsonFileOf('.claude/settings.json', settings)];

  return files;
};
