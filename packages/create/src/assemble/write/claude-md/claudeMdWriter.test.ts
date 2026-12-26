import {
  describe,
  expect,
  it,
} from 'vitest';

import { type RuleProject } from '../utils/ruleGroupUtils';

import { claudeMdWriter } from './claudeMdWriter';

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

describe('claudeMdWriter', () => {
  it('imports the AGENTS.md at the root and in each project that picked it', () => {
    const files = claudeMdWriter([
      projectOf('apps/web', ['codex', 'claude-code']),
      projectOf('apps/site', ['claude-code']),
      projectOf('apps/admin', ['codex']),
    ]);

    expect(files).toStrictEqual([
      {
        path: 'CLAUDE.md',
        content: '@AGENTS.md\n',
      },
      {
        path: 'apps/web/CLAUDE.md',
        content: '@AGENTS.md\n',
      },
      {
        path: 'apps/site/CLAUDE.md',
        content: '@AGENTS.md\n',
      },
    ]);
  });

  it('writes none where Claude Code is not picked', () => {
    const files = claudeMdWriter([projectOf('apps/web', ['codex'])]);

    expect(files).toStrictEqual([]);
  });
});
