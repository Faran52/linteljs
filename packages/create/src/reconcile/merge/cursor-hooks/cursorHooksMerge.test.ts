import {
  describe,
  expect,
  it,
} from 'vitest';

import { cursorHooksMerge } from './cursorHooksMerge';

const PATH = '.cursor/hooks.json';

const OURS = { command: 'node plugins/linteljs/hooks/gitSafetyGuardHook.ts' };

const textOf = (settings: object): string => {
  return `${JSON.stringify(settings, null, 2)}\n`;
};

const TREE = textOf({
  version: 1,
  hooks: { beforeShellExecution: [OURS] },
});

describe('cursorHooksMerge', () => {
  it('keeps the version and the hooks of the project, ours once after them', () => {
    const own = { command: 'node own.ts' };
    const world = textOf({
      version: 2,
      hooks: {
        stop: [own],
        beforeShellExecution: [OURS, own],
      },
    });
    const merged = cursorHooksMerge(world, TREE, PATH);
    const expected = textOf({
      version: 2,
      hooks: {
        stop: [own],
        beforeShellExecution: [own, OURS],
      },
    });

    expect(merged).toBe(expected);
  });

  it('adds the version a file lacks', () => {
    const merged = cursorHooksMerge('{"hooks":{}}', TREE, PATH);
    const expected = textOf({
      hooks: { beforeShellExecution: [OURS] },
      version: 1,
    });

    expect(merged).toBe(expected);
  });

  it('keeps the bytes of a file that holds ours already', () => {
    const world = JSON.stringify(JSON.parse(TREE));
    const merged = cursorHooksMerge(world, TREE, PATH);

    expect(merged).toBe(world);
  });

  it('refuses hooks that are no object', () => {
    expect(() => {
      return cursorHooksMerge('{"hooks":[]}', TREE, PATH);
    }).toThrow(new TypeError('hooks in .cursor/hooks.json must hold an object'));
  });
});
