import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { codexMarketplaceWriter } from './codexMarketplaceWriter';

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

const entryOf = (name: string, source: object, category: string): object => {
  const entry = {
    name,
    policy: {
      installation: 'INSTALLED_BY_DEFAULT',
      authentication: 'ON_INSTALL',
    },
    source,
    category,
  };

  return entry;
};

const LINTELJS = entryOf('linteljs', {
  source: 'local',
  path: './plugins/linteljs',
}, 'Developer Tools');

const PONYTAIL = entryOf('ponytail', {
  source: 'url',
  url: 'https://github.com/DietrichGebert/ponytail.git',
  ref: 'main',
}, 'Productivity');

const CONTEXT7 = entryOf('context7', {
  source: 'git-subdir',
  url: 'https://github.com/anthropics/claude-plugins-official.git',
  path: 'external_plugins/context7',
  ref: 'main',
}, 'Developer Tools');

const FRONTEND_DESIGN = entryOf('frontend-design', {
  source: 'git-subdir',
  url: 'https://github.com/anthropics/claude-plugins-official.git',
  path: 'plugins/frontend-design',
  ref: 'main',
}, 'Design');

const marketplaceOf = (plugins: object[]): object => {
  const marketplace = {
    name: 'linteljs',
    interface: { displayName: 'LintelJS project plugins' },
    plugins,
  };
  const file = {
    path: '.agents/plugins/marketplace.json',
    content: `${JSON.stringify(marketplace, null, 2)}\n`,
  };

  return file;
};

describe('codexMarketplaceWriter', () => {
  it('lists our plugin, then each picked one once, for a workspace', () => {
    const files = codexMarketplaceWriter([
      projectOf('apps/web', ['codex'], ['frontend-design', 'context7']),
      projectOf('apps/site', ['codex'], ['ponytail', 'context7']),
    ]);
    const marketplace = marketplaceOf([
      LINTELJS,
      PONYTAIL,
      CONTEXT7,
      FRONTEND_DESIGN,
    ]);

    expect(files).toStrictEqual([marketplace]);
  });

  it('leaves out a plugin nobody picked', () => {
    const files = codexMarketplaceWriter([projectOf('apps/web', ['codex'], ['context7'])]);
    const marketplace = marketplaceOf([LINTELJS, CONTEXT7]);

    expect(files).toStrictEqual([marketplace]);
  });

  it('writes none where Codex is not picked', () => {
    const files = codexMarketplaceWriter([projectOf('apps/web', ['cursor'], ['context7'])]);

    expect(files).toStrictEqual([]);
  });
});
