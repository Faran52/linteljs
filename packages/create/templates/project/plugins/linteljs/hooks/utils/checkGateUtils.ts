// A commit waits for the project's `check` to pass on the files it would commit.
import {
  commandName,
  COMPUTED,
  type Dialect,
  isAssignment,
  parseCommand,
  type ParsedCommand,
  skipOptions,
  wordsOf,
} from './commandParserUtils.ts';
import { GIT_GLOBAL_VALUED } from './gitSafetyUtils.ts';
import {
  attempt,
  fieldAt,
  type HookSystem,
  hostOf,
  type Json,
  jsonObjectOf,
  readCommand,
  stringAt,
} from './hostUtils.ts';

export type CheckState = 'failed' | 'none' | 'passed' | 'running' | 'stale';

type Result = 'failed' | 'passed' | 'running';

interface Project {
  root: string;
  // Where the state lives: inside the git directory, so per worktree and never committed.
  directory: string;
  index: string;
  manager: string;
  // A linked worktree, not the main one: its git directory is not the common one.
  linked: boolean;
}

interface CheckRecord {
  tree: string;
  result: Result;
}

interface Located {
  commands: ParsedCommand[];
  cwd: string;
  words: string[] | undefined;
}

type RevParseLines = [string, string, string, string, string, ...string[]];

const RESULTS = new Set<Json | undefined>([
  'failed',
  'passed',
  'running',
]);

const isResult = (value: Json | undefined): value is Result => {
  return RESULTS.has(value);
};

const textAt = (value: Json | undefined, key: string): string | undefined => {
  const field = fieldAt(value, key);
  return typeof field === 'string' ? field : undefined;
};

const jsonAt = async (system: HookSystem, path: string): Promise<object | undefined> => {
  return await attempt(async () => {
    const text = await system.readText(path);

    return jsonObjectOf(() => {
      return text;
    });
  });
};

// `devEngines` names the manager on every manager, bun included; `packageManager` is the older field.
export const managerOf = (packageJson: object | undefined): string => {
  const devEngines = fieldAt(fieldAt(packageJson, 'devEngines'), 'packageManager');
  const named = textAt(devEngines, 'name');
  const pinned = textAt(packageJson, 'packageManager');

  if (named !== undefined) {
    return named;
  }

  return pinned === undefined ? 'npm' : pinned.replace(/@.*/u, '');
};

// npm alone needs `run` for a script of its own.
const checkOf = (project: Project): string => {
  return project.manager === 'npm' ? 'npm run check' : `${project.manager} check`;
};

// One line per path `projectOf` asks for.
const REV_PARSE_LINE_COUNT = 5;

// `split` leaves no holes, so a fifth line means the first four are there too.
const hasFiveLines = (lines: string[]): lines is RevParseLines => {
  return lines.length >= REV_PARSE_LINE_COUNT;
};

export const projectOf = async (system: HookSystem, cwd: string): Promise<Project | undefined> => {
  const paths = await attempt(() => {
    return system.git(cwd, [
      'rev-parse',
      '--path-format=absolute',
      '--show-toplevel',
      '--git-path',
      'linteljs',
      '--git-path',
      'index',
      '--git-dir',
      '--git-common-dir',
    ]);
  });

  if (paths === undefined) {
    return undefined;
  }

  const lines = paths.split('\n');

  // A `git` that answers fewer lines (a wrapper, or one older than `--path-format`) has no project to name.
  if (!hasFiveLines(lines)) {
    return undefined;
  }

  const [
    root,
    directory,
    index,
    gitDirectory,
    commonDirectory,
  ] = lines;

  const packageJson = await jsonAt(system, system.join(root, 'package.json'));
  const scripts = fieldAt(packageJson, 'scripts');
  const check = textAt(scripts, 'check');

  if (check === undefined) {
    return undefined;
  }

  const project: Project = {
    root,
    directory,
    index,
    manager: managerOf(packageJson),
    linked: gitDirectory !== commonDirectory,
  };

  return project;
};

const scratchOf = (system: HookSystem, project: Project): string => {
  return system.join(project.directory, 'index');
};

// The work tree as a tree object, built in a copy of the real index so the real one is never touched: untracked
// files join it, ignored ones do not unless already tracked, and unchanged files are not rehashed.
const writeTree = async (system: HookSystem, project: Project, scratch: string): Promise<string> => {
  await system.makeDirectory(project.directory);
  await system.remove(scratch);

  const indexed = await system.exists(project.index);

  if (indexed) {
    await system.copy(project.index, scratch);
  }

  await system.git(project.root, [
    'add',
    '--all',
  ], scratch);

  return await system.git(project.root, ['write-tree'], scratch);
};

export const treeOf = async (system: HookSystem, project: Project): Promise<string | undefined> => {
  const scratch = scratchOf(system, project);

  return await attempt(() => {
    return writeTree(system, project, scratch);
  });
};

const statePath = (system: HookSystem, project: Project): string => {
  return system.join(project.directory, 'check.json');
};

const readRecord = async (system: HookSystem, project: Project): Promise<CheckRecord | undefined> => {
  const state = await jsonAt(system, statePath(system, project));
  const tree = textAt(state, 'tree');
  const result = fieldAt(state, 'result');

  if (tree === undefined || !isResult(result)) {
    return undefined;
  }

  const checkRecord: CheckRecord = {
    tree,
    result,
  };

  return checkRecord;
};

const writeRecord = async (system: HookSystem, project: Project, checkRecord: CheckRecord): Promise<void> => {
  await system.writeText(statePath(system, project), `${JSON.stringify(checkRecord)}\n`);
};

const cwdOf = (system: HookSystem, payload: object): string => {
  return stringAt(payload, 'cwd') ?? system.cwd;
};

const CD_NAMES = new Set(['cd', 'set-location']);

const HOME = /^~(?=$|[/\\])/u;

const directoryOf = (system: HookSystem, cwd: string, directory: string): string => {
  const expanded = directory.replace(HOME, system.home);

  return system.resolve(cwd, expanded);
};

// Where a `cd <dir>` alone moves to.
const movedTo = ({ opaque, tokens }: ParsedCommand): string | undefined => {
  const [
    name,
    directory,
    ...rest
  ] = tokens;
  const named = commandName(name);

  return !opaque && rest.length === 0 && CD_NAMES.has(named) ? directory : undefined;
};

// A leading `cd <dir> &&` runs the rest in <dir>, and only when the move worked, so its exit is the rest's.
const locate = (system: HookSystem, cwd: string, command: string, dialect: Dialect): Located => {
  const and = command.indexOf('&&');
  const head = command.slice(0, Math.max(and, 0));
  const move = parseCommand(head, dialect)?.[0];
  const target = move === undefined ? undefined : movedTo(move);
  const rest = target === undefined ? command : command.slice(and + 2);
  // An unreadable line commits nothing here: the git guard denies it.
  const located: Located = {
    commands: parseCommand(rest, dialect) ?? [],
    cwd: target === undefined ? cwd : directoryOf(system, cwd, target),
    words: wordsOf(rest, dialect),
  };

  return located;
};

// Claude Code's own calls only: Cursor runs a copy of these hooks, and no other host is given them.
const claudeCommandOf = (system: HookSystem, payload: object): Located | undefined => {
  const input = hostOf(payload) === 'claude' ? readCommand(payload, undefined, system.platform) : undefined;
  const cwd = cwdOf(system, payload);

  return input === undefined ? undefined : locate(system, cwd, input.command, input.dialect);
};

// The git options before `commit`, or nothing when the command is no commit.
const commitOptionsOf = ({ tokens }: ParsedCommand): string[] | undefined => {
  // An option left without its value takes every token, so no subcommand follows.
  const index = skipOptions(tokens, 1, GIT_GLOBAL_VALUED) ?? tokens.length;
  const commits = commandName(tokens[0]) === 'git' && tokens[index] === 'commit';

  return commits ? tokens.slice(1, index) : undefined;
};

// Each `git -C <dir>` moves git on from the last; `--git-dir` and `--work-tree` are not followed.
const gitCwdOf = (system: HookSystem, options: string[], cwd: string): string => {
  let directory = cwd;
  let option = '';

  for (const token of options) {
    directory = option === '-C' ? directoryOf(system, directory, token) : directory;
    option = option === '' && GIT_GLOBAL_VALUED.has(token) ? token : '';
  }

  return directory;
};

// `2>&1` and `>out.log` carry their file; `>`, `2>`, `&>` and `<` alone take the next word as theirs.
const REDIRECT = /^\d*(?:&>>?|>>?&?|<&?)/u;

const withoutRedirects = (tokens: string[]): string[] => {
  const words: string[] = [];
  let target = false;

  for (const token of tokens) {
    const redirect = REDIRECT.exec(token)?.[0];

    if (!target && redirect === undefined) {
      words.push(token);
    }

    target = !target && redirect === token;
  }

  return words;
};

// A leading `NAME=value` only sets the check's environment, unless its value is computed.
const isPlainAssignment = (word: string): boolean => {
  return isAssignment(word) && !word.includes(COMPUTED);
};

// With every word an assignment, the slice keeps the last one, which no check equals.
const commandOf = (words: string[]): string => {
  const start = words
    .findIndex((word) => {
      return !isPlainAssignment(word);
    });
  const run = withoutRedirects(words.slice(start));

  return run.join(' ');
};

// A manager runs the script of the nearest package.json, so below another one than the root's it runs that project's.
const runsAtRoot = async (system: HookSystem, project: Project, cwd: string): Promise<boolean> => {
  const paths = await attempt(() => {
    return system.git(cwd, [
      'rev-parse',
      '--show-toplevel',
      '--show-prefix',
    ]);
  });

  // At the root git's trimmed output has no prefix line.
  if (paths === project.root) {
    return true;
  }

  if (paths?.startsWith(`${project.root}\n`) !== true) {
    return false;
  }

  const folders = paths
    .slice(project.root.length + 1)
    .replace(/\/$/u, '')
    .split('/');
  let directory = project.root;

  for (const folder of folders) {
    directory = system.join(directory, folder);
    const isProject = await system.exists(system.join(directory, 'package.json'));

    if (isProject) {
      return false;
    }
  }

  return true;
};

// The check alone counts, its output redirected or not, after leading environment assignments and a leading
// `cd <dir> &&`, or none: a pipe hides its exit status, and any other chain adds to it.
const checkProjectOf = async (system: HookSystem, payload: object): Promise<Project | undefined> => {
  const located = claudeCommandOf(system, payload);

  if (located === undefined) {
    return undefined;
  }

  const project = await projectOf(system, located.cwd);
  const command = located.words === undefined ? undefined : commandOf(located.words);

  if (project === undefined) {
    return undefined;
  }

  const isCheck = command === checkOf(project) || command === `${project.manager} run check`;
  const ran = isCheck && await runsAtRoot(system, project, located.cwd);

  return ran ? project : undefined;
};

const stateOf = async (system: HookSystem, project: Project): Promise<CheckState> => {
  const checkRecord = await readRecord(system, project);

  if (checkRecord?.result !== 'passed') {
    return checkRecord?.result ?? 'none';
  }

  const tree = await treeOf(system, project);

  return tree === checkRecord.tree ? 'passed' : 'stale';
};

export const checkState = async (system: HookSystem, cwd: string): Promise<CheckState | undefined> => {
  const project = await projectOf(system, cwd);
  return project === undefined ? undefined : await stateOf(system, project);
};

// The tree is taken as the check starts, so a file changed while it runs leaves the pass stale.
export const startCheck = async (system: HookSystem, payload: object): Promise<void> => {
  const project = await checkProjectOf(system, payload);

  if (project === undefined) {
    return;
  }

  const tree = await treeOf(system, project);

  if (tree !== undefined) {
    await writeRecord(system, project, {
      tree,
      result: 'running',
    });
  }
};

// `PostToolUse` alone vouches for nothing: a managed hook also gets it for a failed call, with the error text as
// `tool_response`, and a command moved to the background answers with its `backgroundTaskId` while it still runs.
const outcomeOf = (payload: object): Result => {
  const response = fieldAt(payload, 'tool_response');

  if (stringAt(payload, 'hook_event_name') !== 'PostToolUse' || typeof response !== 'object') {
    return 'failed';
  }

  if (textAt(response, 'backgroundTaskId') !== undefined) {
    return 'running';
  }

  return 'interrupted' in response && response.interrupted === true ? 'failed' : 'passed';
};

// A run moved to the background stays running: nothing reports its exit, so it never passes.
export const finishCheck = async (system: HookSystem, payload: object): Promise<void> => {
  const project = await checkProjectOf(system, payload);

  if (project === undefined) {
    return;
  }

  const checkRecord = await readRecord(system, project);

  if (checkRecord?.result !== 'running') {
    return;
  }

  await writeRecord(system, project, {
    tree: checkRecord.tree,
    result: outcomeOf(payload),
  });
};

const WHY: Record<Result | 'none', string> = {
  none: 'it has not run on these files',
  running: 'it has not finished, or was stopped',
  failed: 'it failed when it last ran',
  passed: 'files changed since it passed',
};

const docsOnlySince = async (system: HookSystem, project: Project, tree: string, base: string): Promise<boolean> => {
  const changed = await attempt(() => {
    return system.git(project.root, [
      'diff-tree',
      '-r',
      '--name-only',
      base,
      tree,
    ]);
  });

  if (changed === undefined) {
    return false;
  }

  return changed
    .split('\n')
    .every((path) => {
      return path === '' || path.endsWith('.md');
    });
};

// Files that match HEAD or the last pass commit freely, and so do ones that differ only in `.md`.
const needsNoCheck = async (system: HookSystem, project: Project, last: CheckRecord | undefined): Promise<boolean> => {
  const bases = ['HEAD'];

  if (last?.result === 'passed') {
    bases.push(last.tree);
  }

  const scratch = scratchOf(system, project);
  const free = await attempt(async () => {
    const tree = await writeTree(system, project, scratch);

    for (const base of bases) {
      const since = await docsOnlySince(system, project, tree, base);

      if (since) {
        return true;
      }
    }

    return false;
  });

  return free ?? false;
};

// A project that sets `LINTELJS_GATE_WORKTREES=off` runs the check once before a branch merges, so a linked
// worktree commits unheld; the main working tree is held as ever.
const unheld = async (system: HookSystem, project: Project): Promise<boolean> => {
  const worktrees = await system.gateWorktrees();

  return project.linked && worktrees === 'off';
};

const heldReason = async (system: HookSystem, project: Project, cwd: string): Promise<string | undefined> => {
  const isUnheld = await unheld(system, project);

  if (isUnheld) {
    return undefined;
  }

  const last = await readRecord(system, project);
  const isFree = await needsNoCheck(system, project, last);

  if (isFree) {
    return undefined;
  }

  const check = checkOf(project);
  const result = last?.result ?? 'none';
  const atRoot = await runsAtRoot(system, project, cwd);
  const run = atRoot ? check : `cd "${project.root}" && ${check}`;
  const alone = atRoot ? '' : ' A run in one project of a workspace checks that project alone, so it is not counted.';

  return `Commit held: \`${check}\` has not passed on these files (${WHY[result]}). Allowing this commit skips `
    + `the check. To pass it instead, run \`${run}\` on its own, or with its output redirected to a file outside `
    + `the work tree (\`${run} > /tmp/check.log 2>&1\`), and commit once it passes, from the work tree or after `
    + '`cd <dir> &&`, with leading `NAME=value` assignments or none. A run piped into another command or chained '
    + `with one is not counted: its exit status is not the check's.${alone}`;
};

export const commitGateReason = async (system: HookSystem, payload: object): Promise<string | undefined> => {
  const located = claudeCommandOf(system, payload);

  if (located === undefined) {
    return undefined;
  }

  const cwd = cwdOf(system, payload);

  for (const options of located.commands.map(commitOptionsOf)) {
    const project = options === undefined ? undefined : await projectOf(system, gitCwdOf(system, options, located.cwd));
    const reason = project === undefined ? undefined : await heldReason(system, project, cwd);

    if (reason !== undefined) {
      return reason;
    }
  }

  return undefined;
};
