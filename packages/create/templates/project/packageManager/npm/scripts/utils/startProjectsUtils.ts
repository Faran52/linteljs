import { spawn, spawnSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import { constants } from 'node:os';
import {
  basename,
  dirname,
  join,
  posix,
  resolve,
} from 'node:path';
import {
  kill,
  platform as hostPlatform,
  stderr,
  stdout,
} from 'node:process';
import { createInterface } from 'node:readline';
import { type Readable, type Writable } from 'node:stream';

interface Scripts {
  dev?: string;
}

interface PackagesField {
  packages: string[];
}

interface Manifest {
  name?: string;
  scripts?: Scripts;
  workspaces?: string[] | PackagesField;
}

interface Server {
  // True once the project failed.
  ended: Promise<boolean>;
  signal: (signal: NodeJS.Signals) => void;
}

export interface RunningProjects {
  ended: Promise<number>;
  stop: (signal: NodeJS.Signals) => void;
}

// What a project gets to end by itself before it is killed.
const GRACE_MS = 5000;

// A shell's own code for a run a signal ended, less that signal's number.
const SIGNAL_CODE = 128;

const isManifest = (value: unknown): value is Manifest => {
  return typeof value === 'object' && value !== null;
};

const manifestOf = (path: string): Manifest => {
  const text = readFileSync(path, 'utf8');
  const parsed: unknown = JSON.parse(text);

  if (!isManifest(parsed)) {
    throw new TypeError(`${path} holds no object`);
  }

  return parsed;
};

const workspaceGlobsOf = (root: string): string[] => {
  const path = join(root, 'package.json');
  const { workspaces = [] } = manifestOf(path);

  return Array.isArray(workspaces) ? workspaces : workspaces.packages;
};

// The names of the workspaces that have a `dev` script.
export const devProjectsOf = (root: string): string[] => {
  const globs = workspaceGlobsOf(root);
  const included = globs
    .filter((glob) => {
      return !glob.startsWith('!');
    })
    .map((glob) => {
      return posix.join(glob, 'package.json');
    });
  const excluded = globs
    .filter((glob) => {
      return glob.startsWith('!');
    })
    .map((glob) => {
      const folder = glob.slice(1);

      return posix.join(folder, 'package.json');
    });
  const paths = globSync(included, {
    cwd: root,
    exclude: ['**/node_modules/**', ...excluded],
  });

  return paths
    .map((path) => {
      const manifest = resolve(root, path);
      const { name = basename(dirname(manifest)), scripts } = manifestOf(manifest);
      const project = {
        name,
        hasDev: scripts?.dev !== undefined,
      };

      return project;
    })
    .filter(({ hasDev }) => {
      return hasDev;
    })
    .map(({ name }) => {
      return name;
    })
    .toSorted((left, right) => {
      return left.localeCompare(right, 'en');
    });
};

const relay = (name: string, from: Readable, to: Writable): void => {
  const lines = createInterface({ input: from });

  lines
    .on('line', (line) => {
      to.write(`[${name}] ${line}\n`);
    });
};

// Windows has neither process groups nor signals, so there the whole tree is ended at once.
const signalTree = (pid: number, signal: NodeJS.Signals, platform: NodeJS.Platform): void => {
  if (platform === 'win32') {
    spawnSync(`taskkill /pid ${String(pid)} /t /f`, { shell: true });

    return;
  }

  try {
    kill(-pid, signal);
  }
  catch {
    // The project ended on its own in the meantime.
  }
};

const startProject = (root: string, name: string, platform: NodeJS.Platform): Server => {
  // Through a shell, as npm is a `.cmd` file on Windows.
  const child = spawn(`npm run dev -w "${name}"`, {
    cwd: root,
    shell: true,
    detached: platform !== 'win32',
    stdio: [
      'ignore',
      'pipe',
      'pipe',
    ],
  });
  let isOpen = true;

  relay(name, child.stdout, stdout);
  relay(name, child.stderr, stderr);

  const server: Server = {
    ended: new Promise((settle) => {
      // Once everything that holds its output has ended, not npm alone.
      child
        .once('close', (code) => {
          isOpen = false;
          settle(code !== 0);
        });
    }),
    signal: (signal) => {
      if (isOpen && child.pid !== undefined) {
        signalTree(child.pid, signal, platform);
      }
    },
  };

  return server;
};

export const startProjects = (root: string, platform: NodeJS.Platform = hostPlatform): RunningProjects => {
  const servers = devProjectsOf(root)
    .map((name) => {
      return startProject(root, name, platform);
    });
  let stoppedBy: NodeJS.Signals | null = null;

  const signalAll = (signal: NodeJS.Signals): void => {
    for (const server of servers) {
      server.signal(signal);
    }
  };

  const codeOf = async (): Promise<number> => {
    const endings = servers
      .map(async ({ ended }) => {
        return await ended;
      });
    const failures = await Promise.all(endings);

    if (stoppedBy !== null) {
      return SIGNAL_CODE + constants.signals[stoppedBy];
    }

    return failures.includes(true) ? 1 : 0;
  };

  const running: RunningProjects = {
    ended: codeOf(),
    stop: (signal) => {
      // One Ctrl+C comes twice, from the terminal and through npm.
      if (stoppedBy !== null) {
        return;
      }

      stoppedBy = signal;
      signalAll(signal);
      setTimeout(signalAll, GRACE_MS, 'SIGKILL').unref();
    },
  };

  return running;
};
