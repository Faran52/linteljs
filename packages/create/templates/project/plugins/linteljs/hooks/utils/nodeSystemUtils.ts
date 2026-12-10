// The machine as the scripts reach it: every agent but Claude Code runs the checks as `node` scripts.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import {
  delimiter,
  dirname,
  isAbsolute,
  join,
  resolve,
  sep,
} from 'node:path';

import {
  type DecisionKind,
  decisionOf,
  type HookSystem,
  type Host,
  jsonObjectOf,
  type NodeRun,
} from './hostUtils.ts';

const GIT_NAMES = ['git', 'git.exe'];

const ENCODING = 'utf8';

// From an absolute PATH entry, so a `git` planted in the working directory is never the one run.
const gitCandidates = (): string[] => {
  const path = process.env['PATH'];

  if (path === undefined) {
    return [];
  }

  const directories = path
    .split(delimiter)
    .filter((directory) => {
      return isAbsolute(directory);
    });

  return directories
    .flatMap((directory) => {
      return GIT_NAMES
        .map((name) => {
          return join(directory, name);
        });
    });
};

// A piped stderr is kept from the hook's own output.
const git = (cwd: string, arguments_: string[], index?: string): Promise<string | undefined> => {
  for (const binary of gitCandidates()) {
    if (existsSync(binary)) {
      const output = execFileSync(binary, arguments_, {
        cwd,
        encoding: ENCODING,
        env: {
          ...process.env,
          GIT_INDEX_FILE: index,
        },
        stdio: 'pipe',
      });

      const trimmed = output.trim();

      return Promise.resolve(trimmed);
    }
  }

  return Promise.resolve(undefined);
};

const readText = (path: string): Promise<string | undefined> => {
  try {
    const text = readFileSync(path, ENCODING);

    return Promise.resolve(text);
  }
  catch {
    return Promise.resolve(undefined);
  }
};

const node = (script: string, arguments_: string[]): Promise<NodeRun> => {
  const result = spawnSync(process.execPath, [script, ...arguments_]);
  // stdout then stderr; `join` decodes each as UTF-8.
  const run: NodeRun = {
    status: result.status ?? 1,
    output: result.output.join(''),
  };

  return Promise.resolve(run);
};

export const nodeSystem: HookSystem = {
  // Read when asked, not when loaded: a script's working directory and HOME can change before a check reads them.
  get cwd() {
    return process.cwd();
  },
  get home() {
    return homedir();
  },
  platform: process.platform,
  gateWorktrees: () => {
    const value = process.env['LINTELJS_GATE_WORKTREES'];

    return Promise.resolve(value);
  },
  join,
  resolve,
  dirname,
  sep,
  readText,
  writeText: (path, text) => {
    writeFileSync(path, text);

    return Promise.resolve();
  },
  exists: (path) => {
    const found = existsSync(path);

    return Promise.resolve(found);
  },
  makeDirectory: (path) => {
    mkdirSync(path, { recursive: true });

    return Promise.resolve();
  },
  remove: (path) => {
    rmSync(path, { force: true });

    return Promise.resolve();
  },
  copy: (from, to) => {
    copyFileSync(from, to);

    return Promise.resolve();
  },
  git,
  node,
};

// Descriptor 0, not `node:process`'s stdin, which is set non-blocking and fails a large read with EAGAIN.
export const readPayload = (source: number | string = 0): object | undefined => {
  return jsonObjectOf(() => {
    const text = String(readFileSync(source));
    return text;
  });
};

// Stdout is the decision JSON on one line or nothing: a host parses it whole, and a stray line voids the decision.
export const writeDecision = (host: Host, kind: DecisionKind, text: string | undefined): void => {
  const decision = decisionOf(host, kind, text);

  if (decision !== undefined) {
    process.stdout.write(`${JSON.stringify(decision)}\n`);
  }
};
