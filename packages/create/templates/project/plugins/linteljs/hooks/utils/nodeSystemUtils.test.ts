import { spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  nodeSystem,
  readPayload,
  writeDecision,
} from './nodeSystemUtils.ts';

describe('writeDecision', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes the decision as one line, and nothing when there is none', () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);

    writeDecision('copilot', 'warn', undefined);
    writeDecision('copilot', 'warn', 'why');

    const expected = [['{"additionalContext":"why"}\n']];
    expect(write.mock.calls).toEqual(expected);
  });
});

describe('readPayload', () => {
  it('reads a payload larger than one pipe buffer', () => {
    const command = `git status ${'x'.repeat(4 * 1024 * 1024)}; git stash`;
    const result = spawnSync(process.execPath, [join(import.meta.dirname, '..', 'gitSafetyGuardHook.ts')], {
      input: JSON.stringify({ tool_input: { command } }),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      timeout: 30_000,
    });

    expect(result.stdout).toContain('"permissionDecision":"deny"');
  });

  it.each([
    ['{"tool_name":"Bash"}', { tool_name: 'Bash' }],
    ['{', undefined],
    ['null', undefined],
    ['"text"', undefined],
  ])('reads %s', (input, expected) => {
    const prefix = join(tmpdir(), 'linteljs-payload-');
    const directory = mkdtempSync(prefix);
    const source = join(directory, 'payload.json');
    writeFileSync(source, input);

    const payload = readPayload(source);
    rmSync(directory, { recursive: true });

    expect(payload).toStrictEqual(expected);
  });
});

describe('nodeSystem.node', () => {
  it('answers 1 for a script killed by a signal', async () => {
    const prefix = join(tmpdir(), 'linteljs-node-');
    const directory = mkdtempSync(prefix);
    const script = join(directory, 'killed.js');
    writeFileSync(script, 'process.kill(process.pid, "SIGKILL");');

    const run = await nodeSystem.node(script, []);
    rmSync(directory, { recursive: true });

    expect(run.status).toBe(1);
  });
});
