// Claude Code and Codex send the same payload and read the same decision, so `claude` names both.

import type { Dialect } from './commandParserUtils.ts';

export type Host = 'claude' | 'copilot' | 'cursor' | 'gemini';

export type DecisionKind = 'ask' | 'block' | 'deny' | 'warn';

type PermissionKind = Extract<DecisionKind, 'ask' | 'deny'>;

// The one event each command hook answers under Cursor; `.cursor/hooks.json` registers it there and nowhere else.
export type CursorEvent = 'beforeShellExecution' | 'postToolUse';

export interface CommandInput {
  host: Host;
  command: string;
  dialect: Dialect;
}

export interface EditInput {
  host: Host;
  cwd: string;
  paths: string[];
}

type Field = 'command' | 'content' | 'cursor_version' | 'cwd' | 'file_path'
  | 'file_text' | 'filePath' | 'hook_event_name' | 'new_str' | 'new_string' | 'old_str' | 'old_string' | 'patch'
  | 'path' | 'tool_input' | 'tool_name' | 'tool_response' | 'toolArgs' | 'toolName';

export type Json = number | object | string;

// What the checks need from the machine, so one implementation of each check serves the scripts every agent runs
// (Node) and Claude Code's in-process module (the engine's own calls), which cannot import Node.
export interface NodeRun {
  status: number;
  output: string;
}

export interface HookSystem {
  // The working directory the host gave no `cwd` for.
  cwd: string;
  home: string;
  // As `process.platform` names it: Cursor and Gemini pick the shell dialect by it.
  platform: string;
  // `LINTELJS_GATE_WORKTREES`: the engine reads only variables it is named literally.
  gateWorktrees: () => Promise<string | undefined>;
  join: (...parts: string[]) => string;
  resolve: (...parts: string[]) => string;
  dirname: (path: string) => string;
  sep: string;
  // Rejects for a file that is missing or cannot be read.
  readText: (path: string) => Promise<string>;
  writeText: (path: string, text: string) => Promise<void>;
  exists: (path: string) => Promise<boolean>;
  makeDirectory: (path: string) => Promise<void>;
  remove: (path: string) => Promise<void>;
  copy: (from: string, to: string) => Promise<void>;
  // Git's trimmed output; rejects when git fails or is not found. `index` is `GIT_INDEX_FILE`.
  git: (cwd: string, arguments_: string[], index?: string) => Promise<string>;
  // A TypeScript file run by the same Node that runs the hooks: its exit status, and stdout then stderr.
  node: (script: string, arguments_: string[]) => Promise<NodeRun>;
}

const PATCHED_FILE = /^\*\*\* (?:Add|Update) File: (.+)/u;

// Claude Code's tool payload with Gemini CLI's own event names.
const GEMINI_EVENTS = new Set<string | undefined>(['AfterTool', 'BeforeTool']);

const isObject = (value: unknown): value is object => {
  return typeof value === 'object' && value !== null;
};

// A payload is whatever the host sent, so a field is read only once it proves to be JSON its readers can narrow.
const isJsonEntry = (entry: [string, unknown]): entry is [string, Json] => {
  const [, field] = entry;
  return typeof field === 'number' || typeof field === 'string' || isObject(field);
};

// What the machine refuses reads as nothing.
export const attempt = async <T>(read: () => Promise<T>): Promise<T | undefined> => {
  try {
    return await read();
  }
  catch {
    // Falls through to nothing.
  }

  return undefined;
};

// Unreadable, or JSON that is not an object, reads as nothing.
export const jsonObjectOf = (read: () => string): object | undefined => {
  try {
    const parsed: unknown = JSON.parse(read());
    return isObject(parsed) ? parsed : undefined;
  }
  catch {
    // Falls through to nothing.
  }

  return undefined;
};

export const fieldAt = (value: Json | undefined, key: string): Json | undefined => {
  if (typeof value !== 'object') {
    return undefined;
  }

  const field = Object.entries(value)
    .filter(isJsonEntry)
    .find(([name]) => {
      return name === key;
    });

  return field?.[1];
};

export const stringAt = (value: Json | undefined, key: Field): string | undefined => {
  const field = fieldAt(value, key);
  return typeof field === 'string' ? field : undefined;
};

// Copilot CLI sends `toolArgs` as JSON text and its SDK as an object, so both read as the object.
const toolArgumentsOf = (payload: object): Json | undefined => {
  const toolArguments = fieldAt(payload, 'toolArgs');

  return typeof toolArguments === 'string'
    ? jsonObjectOf(() => {
        return toolArguments;
      })
    : toolArguments;
};

// Every Cursor payload carries `cursor_version`, and only Copilot's camelCase payload names its tool `toolName`.
export const hostOf = (payload: object): Host => {
  if (stringAt(payload, 'cursor_version') !== undefined) {
    return 'cursor';
  }

  const event = stringAt(payload, 'hook_event_name');

  if (GEMINI_EVENTS.has(event)) {
    return 'gemini';
  }

  return 'toolName' in payload ? 'copilot' : 'claude';
};

export const toolInputOf = (payload: object, host: Host): Json | undefined => {
  return host === 'copilot' ? toolArgumentsOf(payload) : fieldAt(payload, 'tool_input');
};

// Cursor also runs Claude Code's hooks, so a payload for any other event is that second copy and stays silent.
export const readCommand = (
  payload: object,
  cursorEvent: CursorEvent | undefined,
  platform: string,
): CommandInput | undefined => {
  const host = hostOf(payload);

  if (host === 'cursor' && stringAt(payload, 'hook_event_name') !== cursorEvent) {
    return undefined;
  }

  const toolInput = toolInputOf(payload, host);
  const command = stringAt(toolInput, 'command') ?? stringAt(payload, 'command');

  if (command === undefined) {
    return undefined;
  }

  const tool = stringAt(payload, 'tool_name') ?? stringAt(payload, 'toolName');
  // Cursor names no shell, and Gemini CLI's one shell tool runs PowerShell on Windows.
  const powershell = host === 'cursor' || host === 'gemini'
    ? platform === 'win32'
    : tool?.toLowerCase() === 'powershell';
  const commandInput: CommandInput = {
    host,
    command,
    dialect: powershell ? 'powershell' : 'bash',
  };

  return commandInput;
};

// Cursor documents no file path on the one edit event that can answer the agent.
export const readEdit = (payload: object): EditInput | undefined => {
  const host = hostOf(payload);

  if (host === 'cursor') {
    return undefined;
  }

  const input = toolInputOf(payload, host);
  const response = fieldAt(payload, 'tool_response');
  const named = [
    stringAt(input, 'file_path'),
    stringAt(input, 'path'),
    stringAt(response, 'filePath'),
  ];
  const patch = stringAt(input, 'command') ?? stringAt(input, 'patch') ?? input;
  const patched = typeof patch === 'string'
    ? patch
        .split(/\r?\n/u)
        .map((line) => {
          return PATCHED_FILE.exec(line)?.[1];
        })
    : [];

  const paths = [...named, ...patched]
    .filter((path) => {
      return path !== undefined;
    });
  const editInput: EditInput = {
    host,
    cwd: stringAt(payload, 'cwd') ?? '',
    paths,
  };

  return editInput;
};

// An ask puts the call to the user, who may allow it.
const isPermission = (kind: DecisionKind): kind is PermissionKind => {
  return kind === 'ask' || kind === 'deny';
};

const cursorDecision = (kind: DecisionKind, text: string): object => {
  const decision = isPermission(kind)
    ? {
        permission: kind,
        user_message: text,
        agent_message: text,
      }
    : { additional_context: text };

  return decision;
};

const copilotDecision = (kind: DecisionKind, text: string): object => {
  const decision = isPermission(kind)
    ? {
        permissionDecision: kind,
        permissionDecisionReason: text,
      }
    : { additionalContext: text };

  return decision;
};

// Gemini CLI documents no ask, so an ask denies there. A warning or a block answers only after the tool, where a
// denial would replace its result.
const geminiDecision = (kind: DecisionKind, text: string): object => {
  const decision = isPermission(kind)
    ? {
        decision: 'deny',
        reason: text,
      }
    : {
        hookSpecificOutput: {
          hookEventName: 'AfterTool',
          additionalContext: text,
        },
      };

  return decision;
};

const claudeDecision = (kind: DecisionKind, text: string): object => {
  if (kind === 'block') {
    const block = {
      decision: 'block',
      reason: text,
    };

    return block;
  }

  const decision = {
    hookSpecificOutput: isPermission(kind)
      ? {
          hookEventName: 'PreToolUse',
          permissionDecision: kind,
          permissionDecisionReason: text,
        }
      : {
          hookEventName: 'PreToolUse',
          additionalContext: text,
        },
  };

  return decision;
};

// Cursor's shell gate answers a clear command too: its own examples print an explicit allow.
export const decisionOf = (host: Host, kind: DecisionKind, text: string | undefined): object | undefined => {
  if (text === undefined) {
    const allow = { permission: 'allow' };

    return host === 'cursor' && isPermission(kind) ? allow : undefined;
  }

  if (host === 'cursor') {
    return cursorDecision(kind, text);
  }

  if (host === 'gemini') {
    return geminiDecision(kind, text);
  }

  return host === 'copilot' ? copilotDecision(kind, text) : claudeDecision(kind, text);
};
