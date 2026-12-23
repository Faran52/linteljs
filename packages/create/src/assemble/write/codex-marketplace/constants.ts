import { type Plugin } from '@config/vocabulary';

interface MarketplaceSource {
  source: 'git-subdir' | 'local' | 'url';
  path?: string;
  ref?: string;
  url?: string;
}

interface MarketplaceEntry {
  source: MarketplaceSource;
  category: 'Design' | 'Developer Tools' | 'Productivity';
}

export const LINTELJS: MarketplaceEntry = {
  // Relative to the workspace root, not to the folder of the marketplace file.
  source: {
    source: 'local',
    path: './plugins/linteljs',
  },
  category: 'Developer Tools',
};

export const THIRD_PARTY: Record<Plugin, MarketplaceEntry> = {
  'ponytail': {
    source: {
      source: 'url',
      url: 'https://github.com/DietrichGebert/ponytail.git',
      ref: 'main',
    },
    category: 'Productivity',
  },
  'context7': {
    source: {
      source: 'git-subdir',
      url: 'https://github.com/anthropics/claude-plugins-official.git',
      path: 'external_plugins/context7',
      ref: 'main',
    },
    category: 'Developer Tools',
  },
  'frontend-design': {
    source: {
      source: 'git-subdir',
      url: 'https://github.com/anthropics/claude-plugins-official.git',
      path: 'plugins/frontend-design',
      ref: 'main',
    },
    category: 'Design',
  },
};

export const POLICY = {
  installation: 'INSTALLED_BY_DEFAULT',
  authentication: 'ON_INSTALL',
};

export const MARKETPLACE = {
  name: 'linteljs',
  interface: { displayName: 'LintelJS project plugins' },
};
