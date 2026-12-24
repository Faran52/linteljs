import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  isAgentFile,
  isOneOf,
  isRemovable,
  matches,
} from './patternUtils';

describe('matches', () => {
  it.each([
    [
      'src/**',
      'src/a/b.ts',
      true,
    ],
    [
      'src/**',
      'srcfile.ts',
      false,
    ],
    [
      'jest.config.*',
      'jest.config.js',
      true,
    ],
    [
      'jest.config.*',
      'jest.config.d/a.js',
      false,
    ],
    [
      'manifest.*.json',
      'manifest.firefox.json',
      true,
    ],
    [
      'manifest.*.json',
      'manifest.json',
      false,
    ],
    [
      'manifest.*.json',
      'manifest.firefox.json.bak',
      false,
    ],
    [
      'a.json',
      'a.json',
      true,
    ],
    [
      'a.json',
      'aXjson',
      false,
    ],
    [
      'a.json',
      'a.json.bak',
      false,
    ],
  ])('reads %s against %s as %s', (pattern, path, expected) => {
    const matched = matches(path, pattern);

    expect(matched).toBe(expected);
  });
});

it('takes a path any one of the patterns does', () => {
  const patterns = ['tsconfig.json', 'vite.config.*'];
  const isConfig = isOneOf('vite.config.ts', patterns);
  const isSource = isOneOf('src/main.ts', patterns);

  expect(isConfig).toBe(true);
  expect(isSource).toBe(false);
});

describe('isRemovable', () => {
  it.each([
    '.github/instructions/linteljs-testing.instructions.md',
    '.cursor/rules/linteljs-testing.mdc',
    '.agents/rules/linteljs-testing.md',
    '.github/hooks/linteljs.json',
    'plugins/linteljs/skills/linteljs/references/testing.md',
    'plugins/linteljs/skills/linteljs/SKILL.md',
    'plugins/linteljs/hooks/codexHooks.json',
    'plugins/linteljs/hooks/gitSafetyGuardHook.ts',
    'plugins/linteljs/.claude-plugin/plugin.json',
    'plugins/linteljs/.claude-plugin/marketplace.json',
    'plugins/linteljs/hooks/banned-pattern-guard.sh',
    'plugins/linteljs/hooks/commandParser.js',
    'plugins/linteljs/hooks/eslint-fix-warning.sh',
    'plugins/linteljs/hooks/git-safety-guard.sh',
  ])('takes %s', (path) => {
    const removable = isRemovable(path);

    expect(removable).toBe(true);
  });

  it.each([
    '.cursor/rules/mine.mdc',
    '.cursor/rules/mine-linteljs-testing.mdc',
    '.cursor/rules/team/linteljs-testing.mdc',
    '.cursor/linteljs-testing.mdc',
    '.github/instructions/mine.instructions.md',
    '.github/copilot-instructions.md',
    '.agents/rules/mine.md',
    'apps/web/.cursor/rules/linteljs-testing.mdc',
    '.github/hooks/mine.json',
    'plugins/linteljs/hooks/mineHook.ts',
    'plugins/linteljs/hooks/mine-guard.sh',
    '.claude/hooks/git-safety-guard.sh',
    'plugins/linteljs/skills/mine/SKILL.md',
    'plugins/linteljs/README.md',
    '.claude/settings.json',
    '.cursor/hooks.json',
    '.gemini/settings.json',
    '.agents/plugins/marketplace.json',
    'AGENTS.md',
  ])('leaves %s', (path) => {
    const removable = isRemovable(path);

    expect(removable).toBe(false);
  });
});

describe('isAgentFile', () => {
  it.each([
    'AGENTS.md',
    'CLAUDE.md',
    'apps/web/AGENTS.md',
    'packages/core/CLAUDE.md',
    '.claude/settings.json',
    '.cursor/rules/linteljs-testing.mdc',
    'plugins/linteljs/hooks/hooks.json',
  ])('takes %s', (path) => {
    const taken = isAgentFile(path);

    expect(taken).toBe(true);
  });

  it.each([
    'package.json',
    'src/AGENTS.md',
    '.cursor/rules/mine.mdc',
    '.husky/pre-commit',
    'eslint.config.ts',
  ])('leaves %s', (path) => {
    const taken = isAgentFile(path);

    expect(taken).toBe(false);
  });
});
