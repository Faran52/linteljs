import {
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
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

const SCRIPT = 'run.mjs';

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

const written = async (script: string): Promise<void> => {
  await writeFile(join(cwd, SCRIPT), script, 'utf8');
};

describe('runSpawn', () => {
  it('resolves a clean exit with status 0', async () => {
    await written('process.exit(0)');

    const result = await runSpawn('node', [SCRIPT], cwd);

    expect(result).toStrictEqual({
      status: 0,
      output: '',
    });
  });

  it('resolves the status a command failed on instead of rejecting', async () => {
    await written('process.exit(2)');

    const result = await runSpawn('node', [SCRIPT], cwd);

    expect(result.status).toBe(2);
  });

  it('leaves what an inherited command printed out of the output', async () => {
    await written('console.log("inherited"); process.exit(1)');

    const result = await runSpawn('node', [SCRIPT], cwd);

    expect(result).toStrictEqual({
      status: 1,
      output: '',
    });
  });

  it('resolves a failure that names the command where there is none', async () => {
    const result = await runSpawn('linteljs-no-such-binary', [], cwd, 'capture');

    expect(result.status).not.toBe(0);
    expect(result.output).toContain('linteljs-no-such-binary');
  });

  it('rejects when nothing can be spawned', async () => {
    const missing = runSpawn('node', ['--version'], join(cwd, 'missing'));

    await expect(missing).rejects.toThrow(/ENOENT/u);
  });

  it('refuses an argument the shell could read as more than a word', async () => {
    const refused = runSpawn('node', ['--version&&exit'], cwd);

    await expect(refused).rejects.toThrow('cannot go through a shell');
  });

  it.each([
    ['tells Angular\'s CLI to skip its analytics prompt', 'NG_CLI_ANALYTICS'],
    ['lets yarn write the lockfile a first install creates, even under CI', 'YARN_ENABLE_IMMUTABLE_INSTALLS'],
    ['lets pnpm add an importer to an existing lockfile, even under CI', 'pnpm_config_frozen_lockfile'],
  ])('%s', async (_title, variable) => {
    await written(`process.exit(process.env.${variable} === "false" ? 0 : 1)`);

    const result = await runSpawn('node', [SCRIPT], cwd);

    expect(result.status).toBe(0);
  });

  it("keeps the caller's repository from the install, so husky's prepare finds this one", async () => {
    vi.stubEnv('GIT_DIR', '/elsewhere/.git');
    vi.stubEnv('LINTELJS_KEPT', 'yes');

    try {
      await written('process.exit(process.env.GIT_DIR === undefined && process.env.LINTELJS_KEPT === "yes" ? 0 : 1)');

      const result = await runSpawn('node', [SCRIPT], cwd);

      expect(result.status).toBe(0);
    }
    finally {
      vi.unstubAllEnvs();
    }
  });

  it('captures what a command printed on both streams', async () => {
    await written('console.log("resolving"); console.error("ERR_NO_MATCH"); process.exit(1)');

    const result = await runSpawn('node', [SCRIPT], cwd, 'capture');

    expect(result.status).toBe(1);
    expect(result.output).toMatch(/^(?:resolving\nERR_NO_MATCH|ERR_NO_MATCH\nresolving)\n$/u);
  });

  it("closes a captured command's input, so nothing can stop to ask", async () => {
    await written('process.stdin.resume(); process.stdin.on("end", () => process.exit(0))');

    const result = await runSpawn('node', [SCRIPT], cwd, 'capture');

    expect(result.status).toBe(0);
  });
});
