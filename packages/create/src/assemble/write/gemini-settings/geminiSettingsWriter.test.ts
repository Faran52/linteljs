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

describe('geminiSettingsWriter', () => {
  it('names AGENTS.md beside the GEMINI.md read by default, once for a workspace', () => {
    const files = geminiSettingsWriter([projectOf('apps/web', ['gemini-cli']), projectOf('apps/site', ['gemini-cli'])]);
    const settings = { context: { fileName: ['AGENTS.md', 'GEMINI.md'] } };

    expect(files).toStrictEqual([
      {
        path: '.gemini/settings.json',
        content: `${JSON.stringify(settings, null, 2)}\n`,
      },
    ]);
  });

  it('writes none where Gemini CLI is not picked', () => {
    const files = geminiSettingsWriter([projectOf('.', ['codex'])]);

    expect(files).toStrictEqual([]);
  });
});
