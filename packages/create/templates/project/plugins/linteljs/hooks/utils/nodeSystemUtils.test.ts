import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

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

const gitVersion = (): Promise<string> => {
  return nodeSystem.git('/', ['--version']);
};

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

describe('nodeSystem', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('answers the directory the process runs in', () => {
    expect(nodeSystem.cwd).toBe(process.cwd());
  });

  it('removes a file, and leaves one already gone', async () => {
    const prefix = join(tmpdir(), 'linteljs-remove-');
    const directory = mkdtempSync(prefix);
    const file = join(directory, 'index');
    writeFileSync(file, 'x');

    await nodeSystem.remove(file);
    const found = existsSync(file);
    await nodeSystem.remove(file);
    rmSync(directory, { recursive: true });

    expect(found).toBe(false);
  });

  it('writes, copies and reads files in a folder it makes', async () => {
    const prefix = join(tmpdir(), 'linteljs-files-');
    const directory = mkdtempSync(prefix);
    const folder = nodeSystem.join(directory, 'a', 'b');
    const file = nodeSystem.join(folder, 'one.txt');
    const copied = nodeSystem.join(folder, 'two.txt');

    await nodeSystem.makeDirectory(folder);
    const before = await nodeSystem.exists(file);
    await nodeSystem.writeText(file, 'text');
    await nodeSystem.copy(file, copied);
    const after = await nodeSystem.exists(copied);
    const text = await nodeSystem.readText(copied);
    rmSync(directory, { recursive: true });

    expect(before).toBe(false);
    expect(after).toBe(true);
    expect(text).toBe('text');
  });

  it('reads the home directory and the worktree setting when asked', async () => {
    vi.stubEnv('HOME', '/somewhere');
    vi.stubEnv('LINTELJS_GATE_WORKTREES', 'off');

    const worktrees = await nodeSystem.gateWorktrees();

    expect(nodeSystem.home).toBe('/somewhere');
    expect(worktrees).toBe('off');
  });

  it('answers what git prints, trimmed', async () => {
    const version = await gitVersion();
    expect(version).toMatch(/^git version \S.*\S$/u);
  });

  it('says it found no git with no PATH', () => {
    vi.stubEnv('PATH', undefined);

    expect(gitVersion).toThrow('No git in an absolute PATH entry');
  });

  it('runs no git from a relative PATH entry', () => {
    const relativeBin = relative(process.cwd(), '/usr/bin');
    vi.stubEnv('PATH', relativeBin);

    expect(gitVersion).toThrow('No git in an absolute PATH entry');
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
