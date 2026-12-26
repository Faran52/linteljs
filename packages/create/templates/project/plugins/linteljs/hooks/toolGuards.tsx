// The checks the scripts give the other agents, run in process for Claude Code: no `node` starts per tool call.
import { CHECK_FAILED, FILE_OPERATION } from './constants.ts';
import { bannedPatternReason } from './utils/bannedPatternUtils.ts';
import {
  commitGateReason,
  finishCheck,
  startCheck,
} from './utils/checkGateUtils.ts';
import { eslintFixReason } from './utils/eslintFixUtils.ts';
import { generatedFileReason } from './utils/generatedFileUtils.ts';
import { gitSafetyReason } from './utils/gitSafetyUtils.ts';
import { type EditInput, type HookSystem } from './utils/hostUtils.ts';

import type { EngineInterface, On } from 'claude-code';
import type { Dialect } from './utils/commandParserUtils.ts';

// The engine resolves no paths: these join with `/`, which Windows takes too.
const SEP = '/';

const ABSOLUTE = /^(?:\/|[a-z]:\/)/iu;

const normalized = (path: string): string => {
  const rooted = path.startsWith(SEP);
  const parts: string[] = [];

  for (const part of path.split(SEP)) {
    if (part === '..') {
      parts.pop();
    }
    else if (part !== '' && part !== '.') {
      parts.push(part);
    }
  }

  const joined = parts.join(SEP);

  return rooted ? `${SEP}${joined}` : joined;
};

const join = (...parts: string[]): string => {
  const joined = parts.join(SEP);

  return normalized(joined);
};

const resolve = (...parts: string[]): string => {
  const from = parts
    .findLastIndex((part) => {
      return ABSOLUTE.test(part);
    });
  const kept = parts.slice(Math.max(from, 0));

  return join(...kept);
};

const dirname = (path: string): string => {
  const cut = path.lastIndexOf(SEP);

  return cut <= 0 ? SEP : path.slice(0, cut);
};

const fileOperation = async ($: EngineInterface, ...arguments_: string[]): Promise<void> => {
  const ran = await $.process.run([
    'node',
    '-e',
    FILE_OPERATION,
    ...arguments_,
  ]);

  if (ran.exitCode !== 0) {
    throw new Error(ran.stderr);
  }
};

const systemOf = async ($: EngineInterface): Promise<HookSystem> => {
  const sessionCwd = await $.session.cwd();
  const unixHome = await $.env.get('HOME');
  const windowsHome = await $.env.get('USERPROFILE');
  const os = await $.env.get('OS');
  const isWindows = os === 'Windows_NT';

  const slashed = (path: string): string => {
    return isWindows ? path.replaceAll('\\', SEP) : path;
  };

  const cwd = slashed(sessionCwd);
  const home = slashed(unixHome ?? windowsHome ?? cwd);
  const system: HookSystem = {
    cwd,
    home,
    platform: isWindows ? 'win32' : 'posix',
    gateWorktrees: async () => {
      return await $.env.get('LINTELJS_GATE_WORKTREES');
    },
    join,
    resolve: (...parts) => {
      return resolve(...parts.map(slashed));
    },
    dirname,
    sep: SEP,
    readText: async (path) => {
      return await $.fs.read(path);
    },
    writeText: async (path, text) => {
      await $.fs.write(path, text);
    },
    exists: async (path) => {
      return await $.fs.exists(path);
    },
    makeDirectory: async (path) => {
      await fileOperation($, 'mkdir', path);
    },
    remove: async (path) => {
      await fileOperation($, 'rm', path);
    },
    copy: async (from, to) => {
      await fileOperation($, 'cp', from, to);
    },
    git: async (directory, arguments_, index) => {
      const init = index === undefined ? { cwd: directory } : { cwd: directory, env: { GIT_INDEX_FILE: index } };
      const ran = await $.process.run(['git', ...arguments_], init);

      if (ran.exitCode !== 0) {
        throw new Error(ran.stderr);
      }

      return ran.stdout.trim();
    },
    node: async (script, arguments_) => {
      const ran = await $.process.run([
        'node',
        script,
        ...arguments_,
      ]);
      const run = {
        status: ran.exitCode,
        output: `${ran.stdout}${ran.stderr}`,
      };

      return run;
    },
  };

  return system;
};

// The payload a command hook would get, for the checks that read one.
const payloadOf = (cwd: string, tool: string, command: string, extra: object): object => {
  const payload = {
    cwd,
    tool_name: tool,
    tool_input: { command },
    ...extra,
  };

  return payload;
};

const editOf = (cwd: string, path: string): EditInput => {
  const edit: EditInput = {
    host: 'claude',
    cwd,
    paths: [path],
  };

  return edit;
};

const REFUSED = { deny: CHECK_FAILED };

// The check record is bookkeeping: one that cannot be kept never holds the command up.
const quietly = async <Value,>(work: Promise<Value>): Promise<Value | undefined> => {
  try {
    return await work;
  }
  catch {
    return undefined;
  }
};

// Claude Code runs commands through `PowerShell` on Windows. A pattern, since the engine types only the tools of the
// machine it runs on.
const SHELLS = /^(?:Bash|PowerShell)$/u;

const dialectOf = (tool: string): Dialect => {
  return tool === 'PowerShell' ? 'powershell' : 'bash';
};

const commandOf = (input: unknown): string | undefined => {
  const isCommand = typeof input === 'object' && input !== null && 'command' in input;

  return isCommand && typeof input.command === 'string' ? input.command : undefined;
};

const RUNS_CHECK = /\bcheck\b/u;

const COMMITS = /\bcommit\b/u;

const withContext = <Ran extends object>(ran: Ran, context: readonly string[], reason: string): Ran => {
  const added = [...context, reason];
  const answered = { ...ran, context: added };

  return answered;
};

// A check that throws before the call runs refuses it; once the call has run, its answer stands.
export const registerToolGuards = (on: On): void => {
  on('tool.call', { tool: SHELLS }, async ($, e, next) => {
    const command = commandOf(e);

    if (command === undefined) {
      return await next(e);
    }

    const dialect = dialectOf(e.tool);
    const unsafe = gitSafetyReason(command, dialect);

    if (unsafe !== undefined) {
      const denied = { deny: unsafe };

      return denied;
    }

    // Only a command naming `check` can start or finish the check, so no other one reads the project.
    const runsCheck = RUNS_CHECK.test(command);
    const system = runsCheck ? await quietly(systemOf($)) : undefined;

    if (system !== undefined) {
      const started = payloadOf(system.cwd, e.tool, command, { hook_event_name: 'PreToolUse' });
      await quietly(startCheck(system, started));
    }

    const ran = await next(e);

    if (ran.deny !== undefined) {
      return ran;
    }

    if (system !== undefined) {
      const event = ran.isError === true ? 'PostToolUseFailure' : 'PostToolUse';
      const finished = payloadOf(system.cwd, e.tool, command, {
        hook_event_name: event,
        tool_response: ran.result ?? {},
      });
      await quietly(finishCheck(system, finished));
    }

    const warning = eslintFixReason(command, dialect);

    return warning === undefined ? ran : withContext(ran, ran.context ?? [], warning);
  });

  on('tool.check', { tool: SHELLS }, async ($, e, next) => {
    const verdict = await next(e);
    const command = commandOf(e.input);

    // Only a command naming `commit` can commit, so no other one reads the project.
    if (verdict.decision === 'deny' || command === undefined || !COMMITS.test(command)) {
      return verdict;
    }

    try {
      const system = await systemOf($);
      const payload = payloadOf(system.cwd, e.tool, command, { hook_event_name: 'PreToolUse' });
      const held = await commitGateReason(system, payload);

      if (held === undefined) {
        return verdict;
      }

      const asked = { decision: 'ask' as const, reason: held };

      return asked;
    }
    catch {
      const refused = { decision: 'deny' as const, reason: CHECK_FAILED };

      return refused;
    }
  });

  on('tool.call', { tool: ['Edit', 'Write'] }, async ($, e, next) => {
    let system: HookSystem;
    let edit: EditInput;

    try {
      system = await systemOf($);
      edit = editOf(system.cwd, e.file_path);
      const generated = await generatedFileReason(system, edit);

      if (generated !== undefined) {
        const denied = { deny: generated };

        return denied;
      }
    }
    catch {
      return REFUSED;
    }

    const ran = await next(e);

    if (ran.deny !== undefined || ran.isError === true) {
      return ran;
    }

    try {
      const root = await $.session.root();
      const banned = await bannedPatternReason(system, edit, root);

      return banned === undefined ? ran : withContext(ran, ran.context ?? [], banned);
    }
    catch {
      return ran;
    }
  });
};
