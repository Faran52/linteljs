import {
  describe,
  expect,
  it,
} from 'vitest';

import { geminiSettingsMerge } from './geminiSettingsMerge';

const textOf = (settings: object): string => {
  return `${JSON.stringify(settings, null, 2)}\n`;
};

const PATH = '.gemini/settings.json';

const hookOf = (command: string): object => {
  const hook = {
    matcher: 'run_shell_command',
    hooks: [{ command }],
  };

  return hook;
};

const HOOKS = { BeforeTool: [hookOf('node "$GEMINI_PROJECT_DIR/plugins/linteljs/hooks/gitSafetyGuardHook.ts"')] };

const TREE = textOf({
  context: { fileName: ['AGENTS.md', 'GEMINI.md'] },
  hooks: HOOKS,
});

describe('geminiSettingsMerge', () => {
  it('keeps every other setting, in place', () => {
    const world = textOf({
      context: { includeDirectories: ['../shared'] },
      ui: { theme: 'GitHub' },
    });
    const merged = geminiSettingsMerge(world, TREE, PATH);
    const expected = textOf({
      context: {
        includeDirectories: ['../shared'],
        fileName: ['AGENTS.md', 'GEMINI.md'],
      },
      ui: { theme: 'GitHub' },
      hooks: HOOKS,
    });

    expect(merged).toBe(expected);
  });

  it('adds the context and the hooks of settings without them', () => {
    const merged = geminiSettingsMerge('{}', TREE, PATH);

    expect(merged).toBe(TREE);
  });

  it.each<[string, string | string[], string[]]>([
    [
      'a single name',
      'CONTEXT.md',
      [
        'CONTEXT.md',
        'AGENTS.md',
        'GEMINI.md',
      ],
    ],
    [
      'a list',
      ['GEMINI.md', 'CONTEXT.md'],
      [
        'GEMINI.md',
        'CONTEXT.md',
        'AGENTS.md',
      ],
    ],
  ])('joins %s', (_label, fileName, expected) => {
    const world = textOf({ context: { fileName } });
    const merged = geminiSettingsMerge(world, TREE, PATH);
    const joined = textOf({
      context: { fileName: expected },
      hooks: HOOKS,
    });

    expect(merged).toBe(joined);
  });

  it('keeps the bytes of a file that names them all and holds our hooks', () => {
    const world = JSON.stringify({
      hooks: HOOKS,
      context: { fileName: ['GEMINI.md', 'AGENTS.md'] },
    });
    const merged = geminiSettingsMerge(world, TREE, PATH);

    expect(merged).toBe(world);
  });

  it('brings an older hook of ours up to date, after the hooks of the project', () => {
    const own = hookOf('node own.ts');
    const context = { fileName: ['AGENTS.md', 'GEMINI.md'] };
    const world = textOf({
      context,
      hooks: { BeforeTool: [hookOf('node plugins/linteljs/hooks/old.ts'), own] },
    });
    const merged = geminiSettingsMerge(world, TREE, PATH);
    const expected = textOf({
      context,
      hooks: { BeforeTool: [own, ...HOOKS.BeforeTool] },
    });

    expect(merged).toBe(expected);
  });

  it.each<[string, string, string]>([
    [
      'hooks',
      '{"hooks":[]}',
      'hooks in .gemini/settings.json must hold an object',
    ],
    [
      'settings',
      '[]',
      '.gemini/settings.json must hold an object',
    ],
    [
      'a context',
      '{"context":[]}',
      'context in .gemini/settings.json must hold an object',
    ],
  ])('refuses %s that are no object', (_label, world, message) => {
    expect(() => {
      return geminiSettingsMerge(world, TREE, PATH);
    }).toThrow(new TypeError(message));
  });

  it('refuses text that is not JSON', () => {
    expect(() => {
      return geminiSettingsMerge('{ broken', TREE, PATH);
    }).toThrow(SyntaxError);
  });
});
