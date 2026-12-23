import {
  describe,
  expect,
  it,
} from 'vitest';

import { type TreeWrite } from '../../../../verify/constants';
import { type RuleProject } from '../../../write/utils/ruleGroupUtils';

import { agentWritesOf } from './agentUtils';
import { writeOf } from './generatedUtils';

const RULES = [
  'type-standards.md',
  'repo-structure.package.md',
  'testing.package.md',
  'testing.standard.md',
]
  .map((path) => {
    const rule = {
      path,
      text: `# ${path}\n`,
    };

    return rule;
  });

const projectOf = (dir: string, agents: string[]): RuleProject => {
  const project: RuleProject = {
    name: 'kit',
    dir,
    answers: {
      target: 'typescript',
      agents,
    },
  };

  return project;
};

const manifestOf = (path: string, scripts: Record<string, string>): TreeWrite => {
  const content = JSON.stringify({ scripts });

  return writeOf(path, content, 'assemble/write/package-json');
};

const contentAt = (writes: readonly TreeWrite[], path: string): string | undefined => {
  return writes
    .find((write) => {
      return write.path === path;
    })
    ?.content;
};

describe('agentWritesOf', () => {
  it('writes the rules and AGENTS.md of a project with an agent', () => {
    const project = projectOf('.', ['codex']);
    const writes = agentWritesOf([project], 'pnpm', RULES, [manifestOf('package.json', { check: 'x' })]);
    const named = writes
      .map(({ path, source }) => {
        const entry: [string, string] = [path, source];

        return entry;
      });

    expect(named).toStrictEqual([
      ['plugins/linteljs/skills/linteljs/references/type-standards.md', 'assemble/write/rule-references'],
      ['plugins/linteljs/skills/linteljs/references/repo-structure.md', 'assemble/write/rule-references'],
      ['plugins/linteljs/skills/linteljs/references/testing.md', 'assemble/write/rule-references'],
      ['AGENTS.md', 'assemble/write/agents-md'],
      ['.agents/plugins/marketplace.json', 'assemble/write/codex-marketplace'],
      ['plugins/linteljs/hooks/codexHooks.json', 'assemble/write/codex-hooks'],
    ]);
  });

  it('writes the CLAUDE.md of a project with Claude Code after its AGENTS.md', () => {
    const project = projectOf('packages/kit', ['claude-code']);
    const writes = agentWritesOf([project], 'pnpm', RULES, []);
    const last = writes.slice(-4, -1);

    expect(last).toMatchObject([
      { path: 'packages/kit/AGENTS.md' },
      {
        path: 'CLAUDE.md',
        content: '@AGENTS.md\n',
        source: 'assemble/write/claude-md',
      },
      { path: 'packages/kit/CLAUDE.md' },
    ]);
  });

  it.each([
    [
      'copilot',
      '.github/instructions/linteljs-testing.instructions.md',
      'copilot-rules',
    ],
    [
      'cursor',
      '.cursor/rules/linteljs-testing.mdc',
      'cursor-rules',
    ],
    [
      'antigravity',
      '.agents/rules/linteljs-testing.md',
      'antigravity-rules',
    ],
  ])('writes the rule files of %s after AGENTS.md', (agent, path, writer) => {
    const project = projectOf('.', [agent]);
    const writes = agentWritesOf([project], 'pnpm', RULES, []);

    expect(writes[6]).toMatchObject({
      path,
      source: `assemble/write/${writer}`,
    });
  });

  it.each([
    [
      'copilot',
      '.github/hooks/linteljs.json',
      'copilot-hooks',
    ],
    [
      'cursor',
      '.cursor/hooks.json',
      'cursor-hooks',
    ],
  ])('wires the hooks of %s last', (agent, path, writer) => {
    const project = projectOf('.', [agent]);
    const writes = agentWritesOf([project], 'pnpm', RULES, []);
    const last = writes.at(-1);

    expect(writes).toHaveLength(8);

    expect(last).toMatchObject({
      path,
      source: `assemble/write/${writer}`,
    });
  });

  it('points Gemini CLI at AGENTS.md', () => {
    const project = projectOf('.', ['gemini-cli']);
    const writes = agentWritesOf([project], 'pnpm', RULES, []);
    const last = writes.at(-1);

    expect(last).toMatchObject({
      path: '.gemini/settings.json',
      source: 'assemble/write/gemini-settings',
    });
  });

  it('writes the Claude Code settings at the root of a workspace', () => {
    const project = projectOf('packages/kit', ['claude-code']);
    const writes = agentWritesOf([project], 'pnpm', RULES, []);
    const last = writes.at(-1);

    expect(last).toMatchObject({
      path: '.claude/settings.json',
      source: 'assemble/write/claude-settings',
    });
  });

  it('reads the scripts of the root and of the project, each from its own package.json', () => {
    const project = projectOf('packages/kit', ['codex']);
    const writes = agentWritesOf([project], 'pnpm', RULES, [
      manifestOf('package.json', { 'lint:fix': 'x' }),
      manifestOf('packages/kit/package.json', { check: 'x' }),
    ]);
    const root = contentAt(writes, 'AGENTS.md');
    const own = contentAt(writes, 'packages/kit/AGENTS.md');

    expect(root).toContain('`pnpm lint:fix`');
    expect(root).not.toContain('`pnpm check`');
    expect(own).toContain('`pnpm check` run here');
  });

  it('reads the scripts of every project', () => {
    const projects = [projectOf('packages/kit', ['codex']), projectOf('packages/tool', ['codex'])];
    const writes = agentWritesOf(projects, 'pnpm', RULES, [
      manifestOf('packages/tool/package.json', { check: 'x' }),
    ]);
    const kit = contentAt(writes, 'packages/kit/AGENTS.md');
    const tool = contentAt(writes, 'packages/tool/AGENTS.md');

    expect(kit).not.toContain('`pnpm check` run here');
    expect(tool).toContain('`pnpm check` run here');
  });

  it('names no script of a package.json that holds no object', () => {
    const project = projectOf('.', ['codex']);
    const writes = agentWritesOf([project], 'pnpm', RULES, [writeOf('package.json', '[]', 'demo')]);
    const content = contentAt(writes, 'AGENTS.md');

    expect(content).toContain('`package.json`');
    expect(content).not.toContain('`pnpm ');
  });

  it('writes nothing with no agent', () => {
    const project = projectOf('.', []);
    const writes = agentWritesOf([project], 'pnpm', RULES, []);

    expect(writes).toStrictEqual([]);
  });
});
