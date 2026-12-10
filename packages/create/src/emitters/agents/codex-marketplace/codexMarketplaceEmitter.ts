import {
  type Answers,
  type Artifact,
  type Plugin,
} from '@config/types';

import { copied, emitted } from '../../utils/artifactUtils';

import { EDIT, SHELL } from './constants';

interface MarketplaceSource {
  source: 'git-subdir' | 'local' | 'url';
  path?: string;
  ref?: string;
  url?: string;
}

interface MarketplacePolicy {
  installation: 'INSTALLED_BY_DEFAULT';
  authentication: 'ON_INSTALL';
}

interface MarketplaceEntry {
  name: Plugin | 'linteljs';
  source: MarketplaceSource;
  policy: MarketplacePolicy;
  category: 'Design' | 'Developer Tools' | 'Productivity';
}

interface CodexCommand {
  type: 'command';
  command: string;
}

interface CodexMatcher {
  matcher: string;
  hooks: CodexCommand[];
}

const LOCAL_LINTEL: MarketplaceEntry = {
  name: 'linteljs',
  source: {
    source: 'local',
    path: './plugins/linteljs',
  },
  policy: {
    installation: 'INSTALLED_BY_DEFAULT',
    authentication: 'ON_INSTALL',
  },
  category: 'Developer Tools',
};

const THIRD_PARTY: Record<Plugin, MarketplaceEntry> = {
  'ponytail': {
    name: 'ponytail',
    source: {
      source: 'url',
      url: 'https://github.com/DietrichGebert/ponytail.git',
      ref: 'main',
    },
    policy: {
      installation: 'INSTALLED_BY_DEFAULT',
      authentication: 'ON_INSTALL',
    },
    category: 'Productivity',
  },
  'context7': {
    name: 'context7',
    source: {
      source: 'git-subdir',
      url: 'https://github.com/anthropics/claude-plugins-official.git',
      path: 'external_plugins/context7',
      ref: 'main',
    },
    policy: {
      installation: 'INSTALLED_BY_DEFAULT',
      authentication: 'ON_INSTALL',
    },
    category: 'Developer Tools',
  },
  'frontend-design': {
    name: 'frontend-design',
    source: {
      source: 'git-subdir',
      url: 'https://github.com/anthropics/claude-plugins-official.git',
      path: 'plugins/frontend-design',
      ref: 'main',
    },
    policy: {
      installation: 'INSTALLED_BY_DEFAULT',
      authentication: 'ON_INSTALL',
    },
    category: 'Design',
  },
};

export const emitCodexMarketplace = (plugins: Plugin[]): string => {
  const marketplace = {
    name: 'linteljs',
    interface: { displayName: 'LintelJS project plugins' },
    plugins: [LOCAL_LINTEL, ...plugins
      .map((plugin) => {
        return THIRD_PARTY[plugin];
      })],
  };

  return `${JSON.stringify(marketplace, null, 2)}\n`;
};

// Codex runs the scripts every agent but Claude Code runs; Claude Code runs the same checks in process.
const command = (name: string): CodexCommand => {
  const entry: CodexCommand = {
    type: 'command',
    command: `node "\${CLAUDE_PLUGIN_ROOT}/hooks/${name}Hook.ts"`,
  };

  return entry;
};

const matcher = (on: string, names: string[]): CodexMatcher => {
  const entry: CodexMatcher = {
    matcher: on,
    hooks: names.map(command),
  };

  return entry;
};

export const codexHooks = (): string => {
  const hooks = {
    hooks: {
      PreToolUse: [
        matcher(SHELL, [
          'gitSafetyGuard',
          'eslintFixWarning',
          'commitGate',
        ]),
        matcher(EDIT, ['generatedFileGuard']),
      ],
      PostToolUse: [
        matcher(EDIT, ['bannedPatternGuard']),
        matcher(SHELL, ['checkRecord']),
      ],
      PostToolUseFailure: [matcher(SHELL, ['checkRecord'])],
    },
  };

  return `${JSON.stringify(hooks, null, 2)}\n`;
};

export const codexMarketplaceEmitter = (answers: Answers): Artifact[] => {
  if (!answers.agents.includes('codex')) {
    return [];
  }

  const marketplace = emitCodexMarketplace(answers.plugins);
  const hooks = codexHooks();
  const artifacts: Artifact[] = [
    emitted('standard', '.agents/plugins/marketplace.json', marketplace),
    copied('plugins/linteljs/.codex-plugin/plugin.json'),
    emitted('standard', 'plugins/linteljs/hooks/codexHooks.json', hooks),
  ];

  return artifacts;
};
