import {
  describe,
  expect,
  it,
} from 'vitest';

import { isRemovable, matches } from './patternUtils';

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

describe('isRemovable', () => {
  it.each([
    '.github/instructions/linteljs-testing.instructions.md',
    '.cursor/rules/linteljs-testing.mdc',
    '.agents/rules/linteljs-testing.md',
    'plugins/linteljs/skills/linteljs/references/testing.md',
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
    'plugins/linteljs/skills/linteljs/SKILL.md',
    'AGENTS.md',
  ])('leaves %s', (path) => {
    const removable = isRemovable(path);

    expect(removable).toBe(false);
  });
});
