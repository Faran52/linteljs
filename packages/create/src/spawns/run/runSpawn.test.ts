import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { runSpawn } from './runSpawn';

let cwd = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-run-');
  cwd = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(cwd, {
    recursive: true,
    force: true,
  });
});

describe('runSpawn', () => {
  it('resolves a clean exit with status 0', async () => {
    const result = await runSpawn('node', ['-e', 'process.exit(0)'], cwd);

    expect(result).toStrictEqual({
      status: 0,
      output: '',
    });
  });

  it('resolves the status a command failed on instead of rejecting', async () => {
    const result = await runSpawn('node', ['-e', 'process.exit(2)'], cwd);

    expect(result.status).toBe(2);
  });

  it('leaves what an inherited command printed out of the output', async () => {
    const result = await runSpawn('node', ['-e', 'console.log("in" + "herited"); process.exit(1)'], cwd);

    expect(result).toStrictEqual({
      status: 1,
      output: '',
    });
  });

  it('rejects when the command cannot be spawned', async () => {
    const missing = runSpawn('linteljs-no-such-binary', [], cwd);

    await expect(missing).rejects.toThrow(/ENOENT/u);
  });

  it.each([
    ['tells Angular\'s CLI to skip its analytics prompt', 'NG_CLI_ANALYTICS'],
    ['lets yarn write the lockfile a first install creates, even under CI', 'YARN_ENABLE_IMMUTABLE_INSTALLS'],
    ['lets pnpm add an importer to an existing lockfile, even under CI', 'pnpm_config_frozen_lockfile'],
  ])('%s', async (_title, variable) => {
    const script = `process.exit(process.env.${variable} === "false" ? 0 : 1)`;

    const result = await runSpawn('node', ['-e', script], cwd);

    expect(result.status).toBe(0);
  });

  it("keeps the caller's repository from the install, so husky's prepare finds this one", async () => {
    vi.stubEnv('GIT_DIR', '/elsewhere/.git');
    vi.stubEnv('LINTELJS_KEPT', 'yes');

    try {
      const script = 'process.exit(process.env.GIT_DIR === undefined && process.env.LINTELJS_KEPT === "yes" ? 0 : 1)';

      const result = await runSpawn('node', ['-e', script], cwd);

      expect(result.status).toBe(0);
    }
    finally {
      vi.unstubAllEnvs();
    }
  });

  it('captures what a command printed on both streams', async () => {
    const result = await runSpawn(
      'node',
      ['-e', 'console.log("resol" + "ving"); console.error("ERR_" + "NO_MATCH"); process.exit(1)'],
      cwd,
      'capture',
    );

    expect(result.status).toBe(1);
    expect(result.output).toMatch(/^(?:resolving\nERR_NO_MATCH|ERR_NO_MATCH\nresolving)\n$/u);
  });

  it("closes a captured command's input, so nothing can stop to ask", async () => {
    const waiting = 'process.stdin.resume(); process.stdin.on("end", () => process.exit(0))';

    const result = await runSpawn('node', ['-e', waiting], cwd, 'capture');

    expect(result.status).toBe(0);
  });
});
