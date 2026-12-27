import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  delimiter,
  dirname,
  join,
} from 'node:path';
import {
  env,
  kill,
  pid as ownPid,
  stderr,
  stdout,
} from 'node:process';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { devProjectsOf, startProjects } from './startProjectsUtils';

const SERVER = 'console.log(`up ${process.pid}`); setInterval(() => {}, 1000);';

const STUBBORN = `process.on('SIGTERM', () => {}); ${SERVER}`;

// Fails where its input stays open.
const READER = `
const late = setTimeout(() => process.exit(1), 5000);

process.stdin
  .on('end', () => clearTimeout(late))
  .resume();
`;

// Leaves a process of its own session behind, which holds the output, and names the npm that ran it.
const LEAVER = `
import { spawn } from 'node:child_process';

const left = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { detached: true, stdio: 'inherit' });

left.unref();
console.log('up ' + process.ppid);
console.log('left ' + left.pid);
`;

// Stands for Windows' own, which ends the process it is given and all below it.
const TASKKILL = '#!/bin/sh\necho "$@" > "$TASKKILL_LOG"\nkill -9 "$2" "$SERVER_PID"\n';

const WAIT = { timeout: 20000 };

let root = '';

const writeAt = async (path: string, content: string): Promise<void> => {
  const file = join(root, path);

  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content, 'utf8');
};

const writeManifest = async (dir: string, manifest: object): Promise<void> => {
  const path = join(dir, 'package.json');
  const text = JSON.stringify(manifest);

  await writeAt(path, text);
};

const writeProject = async (name: string, source: string): Promise<void> => {
  const dir = `apps/${name}`;

  await writeManifest(dir, {
    name,
    scripts: { dev: 'node server.mjs' },
  });

  await writeAt(`${dir}/server.mjs`, source);
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-start-');

  root = await mkdtemp(prefix);
  await writeManifest('', { workspaces: ['apps/*'] });
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();

  await rm(root, {
    recursive: true,
    force: true,
  });
});

describe('devProjectsOf', () => {
  const DEV = { dev: 'node server.mjs' };

  it('names each workspace that has a dev script', async () => {
    await writeManifest('apps/web', {
      name: '@me/web',
      scripts: DEV,
    });

    await writeManifest('apps/admin', {
      name: 'admin',
      scripts: DEV,
    });

    await writeManifest('apps/built', {
      name: 'built',
      scripts: { build: 'node build.mjs' },
    });

    await writeManifest('apps/bare', { name: 'bare' });

    await writeManifest('libs/outside', {
      name: 'outside',
      scripts: DEV,
    });

    const names = devProjectsOf(root);

    expect(names).toEqual(['@me/web', 'admin']);
  });

  it('names a workspace without a name by its folder, as npm does', async () => {
    await writeManifest('apps/web', { scripts: DEV });

    const names = devProjectsOf(root);

    expect(names).toEqual(['web']);
  });

  it('reads every form npm takes for the globs, and nothing installed', async () => {
    await writeManifest('', {
      workspaces: {
        packages: [
          './libs/**/',
          'apps/web',
          '!libs/old',
        ],
      },
    });

    const dirs = [
      'libs/ui',
      'libs/deep/core',
      'libs/old',
      'libs/old/plugin',
      'libs/ui/node_modules/dep',
      'apps/web',
      'apps/admin',
    ];

    for (const dir of dirs) {
      await writeManifest(dir, { scripts: DEV });
    }

    const names = devProjectsOf(root);

    expect(names).toEqual([
      'core',
      'plugin',
      'ui',
      'web',
    ]);
  });

  it('takes a glob that starts with `!` for one to leave out, whatever follows', async () => {
    await writeManifest('', { workspaces: ['apps/*', '!(libs)'] });
    await writeManifest('apps/web', { scripts: DEV });
    await writeManifest('tools', { scripts: DEV });

    const names = devProjectsOf(root);

    expect(names).toEqual(['web']);
  });

  it('leaves out nothing where no glob asks for it', async () => {
    await writeManifest('', { workspaces: ['**'] });
    await writeManifest('web', { scripts: DEV });

    const names = devProjectsOf(root);

    expect(names).toEqual(['web']);
  });

  it('finds none where the root lists no workspaces', async () => {
    await writeManifest('', {});

    const names = devProjectsOf(root);

    expect(names).toEqual([]);
  });

  it.each(['null', '1'])('names a package.json that holds %s, which is no object', async (text) => {
    await writeAt('package.json', text);

    expect(() => {
      devProjectsOf(root);
    }).toThrow(`${join(root, 'package.json')} holds no object`);
  });
});

describe('startProjects', () => {
  const linesOf = (stream: NodeJS.WriteStream): string[] => {
    const lines: string[] = [];

    vi.spyOn(stream, 'write')
      .mockImplementation((chunk) => {
        lines.push(String(chunk));

        return true;
      });

    return lines;
  };

  const pidIn = async (lines: readonly string[], name: string, word: string): Promise<number> => {
    const found = await vi.waitFor(() => {
      const match = new RegExp(String.raw`^\[${name}\] ${word} (\d+)$`, 'mu').exec(lines.join(''));

      if (match === null) {
        throw new Error(`${name} is not up`);
      }

      return match;
    }, WAIT);

    return Number(found[1]);
  };

  const isRunning = (pid: number): boolean => {
    try {
      return kill(pid, 0);
    }
    catch {
      return false;
    }
  };

  // The system may list a killed process a moment longer.
  const goneOf = async (pid: number): Promise<boolean> => {
    return await vi.waitUntil(() => {
      return !isRunning(pid);
    }, WAIT);
  };

  const groupOf = (pid: number): number => {
    const { stdout: group } = spawnSync('/bin/ps', [
      '-o',
      'pgid=',
      '-p',
      String(pid),
    ], { encoding: 'utf8' });

    return Number(group);
  };

  const stubTaskkill = async (): Promise<string> => {
    const bin = join(root, 'bin');
    const taskkill = join(bin, 'taskkill');
    const log = join(root, 'taskkill.log');
    const { PATH: path } = env;
    const paths = [bin, path];

    await writeAt('bin/taskkill', TASKKILL);
    await chmod(taskkill, 0o755);
    vi.stubEnv('PATH', paths.join(delimiter));
    vi.stubEnv('TASKKILL_LOG', log);

    return log;
  };

  it('ends at once and well where nothing has a dev script', async () => {
    const { ended } = startProjects(root);
    const code = await ended;

    expect(code).toBe(0);
  });

  it('ends well once every project has', async () => {
    const lines = linesOf(stdout);

    await writeProject('web', 'process.stdout.write("one\\ntwo")');

    const { ended } = startProjects(root);
    const code = await ended;

    expect(code).toBe(0);
    expect(lines).toContain('[web] one\n');
    expect(lines).toContain('[web] two\n');
  });

  it('gives a project no input to wait for', async () => {
    await writeProject('web', READER);

    const { ended } = startProjects(root);
    const code = await ended;

    expect(code).toBe(0);
  });

  it('keeps the others running where one fails, and fails in the end', async () => {
    const lines = linesOf(stdout);
    const errors = linesOf(stderr);

    await writeProject('bad', 'console.error("broken"); process.exit(3);');
    await writeProject('web', SERVER);

    const { ended } = startProjects(root);
    const pid = await pidIn(lines, 'web', 'up');

    await vi.waitFor(() => {
      expect(errors).toContain('[bad] npm error code 3\n');
    }, WAIT);

    const isUp = isRunning(pid);

    kill(pid, 'SIGTERM');

    const code = await ended;

    expect(errors).toContain('[bad] broken\n');
    expect(isUp).toBe(true);
    expect(code).toBe(1);
  });

  it('starts every project at once and stops them all, whatever npm repeats', async () => {
    const lines = linesOf(stdout);

    linesOf(stderr);
    await writeProject('admin', SERVER);
    await writeProject('web', SERVER);

    const { ended, stop } = startProjects(root);
    const admin = await pidIn(lines, 'admin', 'up');
    const web = await pidIn(lines, 'web', 'up');

    stop('SIGINT');
    stop('SIGTERM');

    const code = await ended;
    const isAdminGone = await goneOf(admin);
    const isWebGone = await goneOf(web);

    expect(code).toBe(130);
    expect(isAdminGone).toBe(true);
    expect(isWebGone).toBe(true);
  });

  it('kills a project that is still up after its grace', async () => {
    const lines = linesOf(stdout);

    linesOf(stderr);
    await writeProject('web', STUBBORN);

    const { ended, stop } = startProjects(root);
    const pid = await pidIn(lines, 'web', 'up');

    vi.useFakeTimers({ toFake: ['setTimeout'] });
    stop('SIGTERM');

    const isUp = isRunning(pid);

    vi.advanceTimersByTime(5000);
    vi.useRealTimers();

    const code = await ended;

    expect(isUp).toBe(true);
    const isGone = await goneOf(pid);

    expect(code).toBe(143);
    expect(isGone).toBe(true);
  });

  it('has nothing to signal where npm ended and left a process behind', async () => {
    const lines = linesOf(stdout);

    await writeProject('web', LEAVER);

    const { ended, stop } = startProjects(root);
    const npm = await pidIn(lines, 'web', 'up');
    const left = await pidIn(lines, 'web', 'left');

    await vi.waitFor(() => {
      const isUp = isRunning(npm);

      expect(isUp).toBe(false);
    }, WAIT);

    stop('SIGINT');
    kill(left, 'SIGKILL');

    const code = await ended;

    expect(code).toBe(130);
  });

  it('ends the whole tree through taskkill on Windows', async () => {
    const lines = linesOf(stdout);
    const log = await stubTaskkill();

    linesOf(stderr);
    await writeProject('web', SERVER);

    const { ended, stop } = startProjects(root, 'win32');
    const pid = await pidIn(lines, 'web', 'up');

    const group = groupOf(pid);
    const ownGroup = groupOf(ownPid);

    vi.stubEnv('SERVER_PID', String(pid));
    stop('SIGINT');

    const isToldAtOnce = existsSync(log);
    const code = await ended;
    const words = await readFile(log, 'utf8');
    const isGone = await goneOf(pid);

    expect(group).toBe(ownGroup);
    expect(isToldAtOnce).toBe(true);
    expect(code).toBe(130);
    expect(words).toMatch(/^\/pid \d+ \/t \/f\n$/u);
    expect(isGone).toBe(true);
  });

  it('leaves a project that has ended alone, as its id may be another process by then', async () => {
    linesOf(stdout);

    const log = await stubTaskkill();

    await writeProject('web', 'console.log("done")');

    const { ended, stop } = startProjects(root, 'win32');

    await ended;
    stop('SIGINT');

    const isSignalled = existsSync(log);

    expect(isSignalled).toBe(false);
  });
});
