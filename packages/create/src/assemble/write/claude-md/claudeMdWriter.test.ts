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
  it('imports the AGENTS.md of a single project', () => {
    const files = claudeMdWriter([projectOf('.', ['codex', 'claude-code'])]);

    expect(files).toStrictEqual([
      {
        path: 'CLAUDE.md',
        content: '@AGENTS.md\n',
      },
    ]);
  });

  it('writes one at a monorepo\'s root and one in each project', () => {
    const files = claudeMdWriter([projectOf('apps/web', ['claude-code']), projectOf('apps/site', ['claude-code'])]);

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
    const files = claudeMdWriter([projectOf('.', ['codex'])]);

    expect(files).toStrictEqual([]);
  });
});
