import {
  describe,
  expect,
  it,
} from 'vitest';

import { cursorHooksStrip } from './cursorHooksStrip';

const PATH = '.cursor/hooks.json';

const OURS = { command: 'node plugins/linteljs/hooks/gitSafetyGuardHook.ts' };

const OWN = { command: 'node own.ts' };

const textOf = (settings: object): string => {
  return `${JSON.stringify(settings, null, 2)}\n`;
};

describe('cursorHooksStrip', () => {
  it('answers null for a file that holds our hooks alone', () => {
    const world = textOf({
      version: 1,
      hooks: { beforeShellExecution: [OURS] },
    });
    const stripped = cursorHooksStrip(world, PATH);

    expect(stripped).toBeNull();
  });

  it('keeps the hooks of the project', () => {
    const world = textOf({
      version: 1,
      hooks: {
        beforeShellExecution: [OURS, OWN],
        postToolUse: [OURS],
      },
    });
    const stripped = cursorHooksStrip(world, PATH);
    const expected = textOf({
      version: 1,
      hooks: { beforeShellExecution: [OWN] },
    });

    expect(stripped).toBe(expected);
  });

  it('keeps a file under another version', () => {
    const world = textOf({
      version: 2,
      hooks: { stop: [OURS] },
    });
    const stripped = cursorHooksStrip(world, PATH);
    const expected = textOf({ version: 2 });

    expect(stripped).toBe(expected);
  });

  it('keeps the bytes of a file that holds none of ours', () => {
    const world = '{"version":1}';
    const stripped = cursorHooksStrip(world, PATH);

    expect(stripped).toBe(world);
  });
});
