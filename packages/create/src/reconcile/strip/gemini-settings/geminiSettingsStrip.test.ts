import {
  describe,
  expect,
  it,
} from 'vitest';

import { geminiSettingsStrip } from './geminiSettingsStrip';

const PATH = '.gemini/settings.json';

const CONTEXT = { fileName: ['AGENTS.md', 'GEMINI.md'] };

const HOOKS = {
  BeforeTool: [
    {
      matcher: 'run_shell_command',
      hooks: [{ command: 'node "$GEMINI_PROJECT_DIR/plugins/linteljs/hooks/gitSafetyGuardHook.ts"' }],
    },
  ],
};

const textOf = (settings: object): string => {
  return `${JSON.stringify(settings, null, 2)}\n`;
};

describe('geminiSettingsStrip', () => {
  it('answers null for a file that holds our context and hooks alone', () => {
    const world = textOf({
      context: CONTEXT,
      hooks: HOOKS,
    });
    const stripped = geminiSettingsStrip(world, PATH);

    expect(stripped).toBeNull();
  });

  it('takes our hooks out, and leaves the context beside a setting of the project', () => {
    const own = {
      ui: { theme: 'GitHub' },
      context: CONTEXT,
    };
    const world = textOf({
      ...own,
      hooks: HOOKS,
    });
    const stripped = geminiSettingsStrip(world, PATH);
    const expected = textOf(own);

    expect(stripped).toBe(expected);
  });

  it('keeps a context the project added to', () => {
    const own = { context: { fileName: [...CONTEXT.fileName, 'CONTEXT.md'] } };
    const world = textOf({
      ...own,
      hooks: HOOKS,
    });
    const stripped = geminiSettingsStrip(world, PATH);
    const expected = textOf(own);

    expect(stripped).toBe(expected);
  });

  it('keeps the bytes of a file that holds none of our hooks', () => {
    const world = JSON.stringify({ context: CONTEXT });
    const stripped = geminiSettingsStrip(world, PATH);

    expect(stripped).toBe(world);
  });
});
