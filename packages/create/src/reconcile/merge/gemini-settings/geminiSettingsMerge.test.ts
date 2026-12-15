import {
  describe,
  expect,
  it,
} from 'vitest';

import { geminiSettingsMerge } from './geminiSettingsMerge';

const textOf = (settings: object): string => {
  return `${JSON.stringify(settings, null, 2)}\n`;
};

const TREE = textOf({ context: { fileName: ['AGENTS.md', 'GEMINI.md'] } });

describe('geminiSettingsMerge', () => {
  it('keeps every other setting, in place', () => {
    const world = textOf({
      context: { includeDirectories: ['../shared'] },
      ui: { theme: 'GitHub' },
    });
    const merged = geminiSettingsMerge(world, TREE);
    const expected = textOf({
      context: {
        includeDirectories: ['../shared'],
        fileName: ['AGENTS.md', 'GEMINI.md'],
      },
      ui: { theme: 'GitHub' },
    });

    expect(merged).toBe(expected);
  });

  it('adds the context of settings without one', () => {
    const merged = geminiSettingsMerge('{}', TREE);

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
    const merged = geminiSettingsMerge(world, TREE);
    const joined = textOf({ context: { fileName: expected } });

    expect(merged).toBe(joined);
  });

  it('keeps the bytes of a file that names them all', () => {
    const world = '{"context":{"fileName":["GEMINI.md","AGENTS.md"]}}';
    const merged = geminiSettingsMerge(world, TREE);

    expect(merged).toBe(world);
  });

  it.each<[string, string, string]>([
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
      return geminiSettingsMerge(world, TREE);
    }).toThrow(new TypeError(message));
  });

  it('refuses text that is not JSON', () => {
    expect(() => {
      return geminiSettingsMerge('{ broken', TREE);
    }).toThrow(SyntaxError);
  });
});
