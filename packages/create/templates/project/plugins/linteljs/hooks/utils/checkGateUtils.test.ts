import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import {
  basename,
  delimiter,
  dirname,
  join,
  relative,
} from 'node:path';

import { FINISHED_BASH, shellResult } from '@mocks/checkedProject';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  checkState,
  commitGateReason,
  finishCheck,
  managerOf,
  projectOf,
  startCheck,
  treeOf,
} from './checkGateUtils.ts';
import { nodeSystem } from './nodeSystemUtils.ts';

let root = '';

const git = (...arguments_: string[]): string => {
  const output = execFileSync('/usr/bin/git', arguments_, {
    cwd: root,
    encoding: 'utf8',
    stdio: [
      'ignore',
      'pipe',
      'ignore',
    ],
  });

  return output.trim();
};

const writeManifest = (manifest: object): void => {
  writeFileSync(join(root, 'package.json'), JSON.stringify(manifest));
};

const shell = (command: string, event = 'PreToolUse', tool = 'Bash'): object => {
  const payload = {
    cwd: root,
    hook_event_name: event,
    tool_name: tool,
    tool_input: { command },
  };

  return payload;
};

const runCheck = async (command: string, event = 'PostToolUse'): Promise<void> => {
  await startCheck(nodeSystem, shell(command));
  await finishCheck(nodeSystem, shellResult(root, command, event));
};

const scratchDirectory = (name: string): string => {
  const prefix = join(tmpdir(), `linteljs-${name}-`);
  const directory = mkdtempSync(prefix);

  return realpathSync(directory);
};

// A linked worktree with code to commit, inside the scratch repository so it goes when that does.
const linkedWorktree = (): string => {
  const worktree = join(root, 'linked');
  git('add', 'package.json');
  git('-c', 'user.name=x', '-c', 'user.email=x@x', 'commit', '--quiet', '-m', 'x');
  git('worktree', 'add', '--quiet', worktree);
  writeFileSync(join(worktree, 'a.ts'), 'x');

  return worktree;
};

// A second package.json below the root's, and a folder of that project to run from.
const workspaceProject = (): string => {
  const source = join(root, 'apps/web/src');
  mkdirSync(source, { recursive: true });
  writeFileSync(join(root, 'apps/web/package.json'), '{"scripts":{"check":"true"}}');

  return source;
};

const statePath = (): string => {
  const directory = git('rev-parse', '--path-format=absolute', '--git-path', 'linteljs');
  return join(directory, 'check.json');
};

beforeEach(() => {
  const prefix = join(tmpdir(), 'linteljs-check-gate-');
  const directory = mkdtempSync(prefix);
  root = realpathSync(directory);
  git('init', '--quiet');

  writeManifest({
    packageManager: 'pnpm@11.0.0',
    scripts: { check: 'true' },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();

  rmSync(root, {
    force: true,
    recursive: true,
  });
});

describe('managerOf', () => {
  it.each([
    [{ devEngines: { packageManager: { name: 'bun' } } }, 'bun'],
    [{ packageManager: 'yarn@4.1.0' }, 'yarn'],
    [{ packageManager: 'pnpm' }, 'pnpm'],
    [{ devEngines: { packageManager: 'pnpm' } }, 'npm'],
    [{ devEngines: { packageManager: { name: 1 } }, packageManager: 'yarn@4.1.0' }, 'yarn'],
    [{}, 'npm'],
    [undefined, 'npm'],
  ])('reads %j as %s', (manifest, expected) => {
    const manager = managerOf(manifest);
    expect(manager).toBe(expected);
  });
});

describe('projectOf', () => {
  it('reads the root, the state directory, the index and the manager', async () => {
    const project = await projectOf(nodeSystem, root);

    expect(project).toEqual({
      root,
      directory: join(root, '.git/linteljs'),
      index: join(root, '.git/index'),
      manager: 'pnpm',
      linked: false,
    });
  });

  it.each([
    ['a PATH of relative entries only', 'bin:.'],
    ['no PATH', undefined],
  ])('answers nothing with %s, so no git in the working directory runs', async (_label, path) => {
    vi.stubEnv('PATH', path);
    const project = await projectOf(nodeSystem, root);
    expect(project).toBeUndefined();
  });

  it('runs the first git in an absolute PATH entry, past a relative one and one with no git', async () => {
    const planted = scratchDirectory('planted');
    const empty = scratchDirectory('empty');
    const failing = '#!/bin/sh\nexit 1\n';
    writeFileSync(join(planted, 'git'), failing, { mode: 0o755 });
    const relativePlanted = relative(process.cwd(), planted);

    const path = [
      relativePlanted,
      empty,
      '/usr/bin',
    ].join(delimiter);

    vi.stubEnv('PATH', path);

    const project = await projectOf(nodeSystem, root);
    rmSync(planted, { recursive: true });
    rmSync(empty, { recursive: true });

    expect(project?.root).toBe(root);
  });

  it.each([
    ['one', 'echo {root}'],
    ['four', 'printf "{root}\\n{root}\\n{root}\\n{root}\\n"'],
  ])('answers nothing from a git that names %s of its five paths', async (_label, script) => {
    const planted = scratchDirectory('short');
    const body = script.replaceAll('{root}', root);
    writeFileSync(join(planted, 'git'), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
    vi.stubEnv('PATH', planted);

    const project = await projectOf(nodeSystem, root);
    rmSync(planted, { recursive: true });

    expect(project).toBeUndefined();
  });

  it('keeps what git writes to stderr out of the hook\'s output', async () => {
    rmSync(join(root, '.git'), {
      force: true,
      recursive: true,
    });

    const write = vi.spyOn(process.stderr, 'write');

    await projectOf(nodeSystem, root);
    const calls = write.mock.calls.length;
    write.mockRestore();

    expect(calls).toBe(0);
  });

  it('answers nothing for a project with no check script, or outside a repository', async () => {
    writeManifest({ scripts: { test: 'true' } });
    const unchecked = await projectOf(nodeSystem, root);

    rmSync(join(root, '.git'), {
      force: true,
      recursive: true,
    });

    writeManifest({ scripts: { check: 'true' } });
    const outside = await projectOf(nodeSystem, root);

    expect(unchecked).toBeUndefined();
    expect(outside).toBeUndefined();
  });
});

describe('treeOf', () => {
  it('counts untracked files, leaves ignored ones out, and never touches the real index', async () => {
    writeFileSync(join(root, '.gitignore'), 'ignored.txt\n');
    git('add', '.gitignore');
    const staged = git('diff', '--cached', '--name-only');
    const project = await projectOf(nodeSystem, root);
    const first = project === undefined ? undefined : await treeOf(nodeSystem, project);
    writeFileSync(join(root, 'ignored.txt'), 'x');
    const ignored = project === undefined ? undefined : await treeOf(nodeSystem, project);
    writeFileSync(join(root, 'new.ts'), 'x');
    const untracked = project === undefined ? undefined : await treeOf(nodeSystem, project);
    const stagedAfter = git('diff', '--cached', '--name-only');

    expect(first).toMatch(/^[\da-f]{40}$/u);
    expect(ignored).toBe(first);
    expect(untracked).not.toBe(first);
    expect(stagedAfter).toBe(staged);
  });

  it('keeps a tracked file that is now ignored', async () => {
    writeFileSync(join(root, 'tracked.txt'), 'x');
    git('add', 'tracked.txt');
    writeFileSync(join(root, '.gitignore'), 'tracked.txt\n');
    const project = await projectOf(nodeSystem, root);
    const tree = project === undefined ? undefined : await treeOf(nodeSystem, project);
    const listing = git('ls-tree', '--name-only', tree ?? 'HEAD');
    const names = listing.split('\n');

    expect(names).toContain('tracked.txt');
  });

  it('builds a tree before the repository has an index', async () => {
    const project = await projectOf(nodeSystem, root);
    const tree = project === undefined ? undefined : await treeOf(nodeSystem, project);
    expect(tree).toMatch(/^[\da-f]{40}$/u);
  });

  it('answers nothing when git refuses', async () => {
    const project = await projectOf(nodeSystem, root);
    const tree = project === undefined
      ? 'no project'
      : await treeOf(nodeSystem, {
          ...project,
          root: join(root, 'missing'),
        });

    expect(tree).toBeUndefined();
  });
});

describe('checkState', () => {
  it('walks from none through running to passed, and goes stale when a file changes', async () => {
    const before = await checkState(nodeSystem, root);
    await startCheck(nodeSystem, shell('pnpm check'));
    const running = await checkState(nodeSystem, root);
    await finishCheck(nodeSystem, shellResult(root, 'pnpm check', 'PostToolUse'));
    const passed = await checkState(nodeSystem, root);
    writeFileSync(join(root, 'changed.ts'), 'x');
    const stale = await checkState(nodeSystem, root);

    expect([
      before,
      running,
      passed,
      stale,
    ]).toEqual([
      'none',
      'running',
      'passed',
      'stale',
    ]);
  });

  it('reads a failed run as failed', async () => {
    await runCheck('pnpm check', 'PostToolUseFailure');
    const state = await checkState(nodeSystem, root);
    expect(state).toBe('failed');
  });

  it('answers nothing outside a checked project', async () => {
    writeManifest({});
    const state = await checkState(nodeSystem, root);
    expect(state).toBeUndefined();
  });

  it.each([
    '{"tree":"abc","result":"done"}',
    '{"result":"passed"}',
    '{',
  ])('reads a state file it cannot trust, %s, as none', async (text) => {
    await runCheck('pnpm check');
    writeFileSync(statePath(), text);
    const state = await checkState(nodeSystem, root);

    expect(state).toBe('none');
  });
});

describe('startCheck and finishCheck', () => {
  it.each([
    'pnpm check',
    'pnpm run check',
    'pnpm check > /tmp/check.log 2>&1',
    'pnpm check >/tmp/check.log',
    'pnpm check &> /tmp/check.log',
    'pnpm check 2> /tmp/errors.log',
    'pnpm check >& /tmp/check.log',
    'cd . && pnpm check',
    'cd . && pnpm check > /tmp/check.log 2>&1',
    'CI=1 pnpm check',
    "CI='a b' pnpm check",
    'FOO=a BAR=b pnpm run check > /tmp/x.log 2>&1',
    'cd . && CI=1 pnpm check > /tmp/check.log 2>&1',
    'pnpm check < /dev/null',
  ])('counts `%s`', async (command) => {
    await runCheck(command);
    const state = await checkState(nodeSystem, root);
    expect(state).toBe('passed');
  });

  it.each([
    'pnpm check | tail',
    'pnpm check 2>&1 | tail -5',
    'pnpm check && echo done',
    'pnpm check; echo $?',
    'cd .; pnpm check',
    'cd . || pnpm check',
    'cd . && pnpm check | tail',
    'cd . && pnpm check && echo done',
    'cd . && cd . && pnpm check',
    'cd "a && b" && pnpm check',
    'echo . && pnpm check',
    'cd && pnpm check',
    'cd . extra && pnpm check',
    'pnpm check --fix',
    'pnpm check > $(mktemp)',
    "pnpm check 'a>b'",
    'CI=$(true) pnpm check',
    'CI="$(true)" pnpm check',
    'CI="$()" pnpm check',
    'CI=`true` pnpm check',
    'CI=1 pnpm check | tail',
    'CI=1 pnpm check && echo done',
    'CI=1; pnpm check',
    'CI=1',
    'env CI=1 pnpm check',
    'time pnpm check',
    'sudo pnpm check',
    "bash -c 'pnpm check'",
    "sh -c 'pnpm check'",
    'npm run check',
    'pnpm lint',
    'git status',
  ])('does not count `%s`', async (command) => {
    await runCheck(command);
    const state = await checkState(nodeSystem, root);
    expect(state).toBe('none');
  });

  it('records a `cd <dir> &&` check, from anywhere, against <dir>', async () => {
    const elsewhere = scratchDirectory('elsewhere');
    const payload = {
      ...shell(`cd ${root} && pnpm check > /tmp/check.log 2>&1`),
      cwd: elsewhere,
    };
    await startCheck(nodeSystem, payload);

    await finishCheck(nodeSystem, {
      ...payload,
      hook_event_name: 'PostToolUse',
      tool_response: FINISHED_BASH,
    });

    const state = await checkState(nodeSystem, root);
    rmSync(elsewhere, { recursive: true });

    expect(state).toBe('passed');
  });

  it.each([
    ['pnpm', 'pnpm check'],
    ['pnpm', 'pnpm run check'],
    ['npm', 'npm run check'],
    ['yarn', 'yarn check'],
    ['bun', 'bun run check'],
  ])('counts %s\'s `%s` in one project of a workspace as nothing, by `cd` or in place', async (name, check) => {
    writeManifest({
      devEngines: { packageManager: { name } },
      scripts: { check: 'true' },
    });

    const source = workspaceProject();
    await runCheck(`cd apps/web && ${check}`);
    await runCheck(`cd apps/web/src && ${check}`);

    await startCheck(nodeSystem, {
      ...shell(check),
      cwd: source,
    });

    const project = await checkState(nodeSystem, root);
    await runCheck(`cd ${source} && cd ../../.. && ${check}`);
    const chained = await checkState(nodeSystem, root);
    await runCheck(`cd apps && ${check}`);
    const between = await checkState(nodeSystem, root);

    expect(project).toBe('none');
    expect(chained).toBe('none');
    expect(between).toBe('passed');
  });

  it.each([
    'pnpm --filter web check',
    'pnpm --filter=web run check',
    'pnpm -C apps/web check',
    'pnpm --dir apps/web check',
    'pnpm -r check',
    'pnpm -w check',
    'npm run check -w web',
    'npm --prefix apps/web run check',
    'yarn workspace web check',
    'yarn --cwd apps/web check',
    'bun --filter web check',
    'bun run --cwd apps/web check',
  ])('counts `%s` as nothing', async (command) => {
    const [name] = command.split(' ');

    writeManifest({
      devEngines: { packageManager: { name } },
      scripts: { check: 'true' },
    });

    workspaceProject();
    await runCheck(command);
    const state = await checkState(nodeSystem, root);

    expect(state).toBe('none');
  });

  it('counts `npm run check` for an npm project, whose bare `npm check` is no script', async () => {
    writeManifest({ scripts: { check: 'true' } });
    await runCheck('npm check');
    const bare = await checkState(nodeSystem, root);
    await runCheck('npm run check');
    const run = await checkState(nodeSystem, root);

    expect(bare).toBe('none');
    expect(run).toBe('passed');
  });

  it('reads a PowerShell check, and ignores a host other than Claude Code', async () => {
    await startCheck(nodeSystem, {
      cursor_version: '2.4.0',
      cwd: root,
      hook_event_name: 'beforeShellExecution',
      command: 'pnpm check',
    });

    const cursor = await checkState(nodeSystem, root);
    await startCheck(nodeSystem, shell('pnpm check', 'PreToolUse', 'PowerShell'));
    const powershell = await checkState(nodeSystem, root);

    expect(cursor).toBe('none');
    expect(powershell).toBe('running');
  });

  it('finishes only a run it saw start, and leaves a finished one as it was', async () => {
    await finishCheck(nodeSystem, shellResult(root, 'pnpm check', 'PostToolUse'));
    const unstarted = await checkState(nodeSystem, root);
    await runCheck('pnpm check', 'PostToolUseFailure');
    await finishCheck(nodeSystem, shellResult(root, 'pnpm check', 'PostToolUse'));
    const finished = await checkState(nodeSystem, root);

    expect(unstarted).toBe('none');
    expect(finished).toBe('failed');
  });

  it('passes a finished run whose result names no background task', async () => {
    const response = {
      ...FINISHED_BASH,
      backgroundTaskId: undefined,
    };
    await startCheck(nodeSystem, shell('pnpm check'));
    await finishCheck(nodeSystem, shellResult(root, 'pnpm check', 'PostToolUse', response));
    const state = await checkState(nodeSystem, root);

    expect(state).toBe('passed');
  });

  it('records the tree taken as the check started', async () => {
    await startCheck(nodeSystem, shell('pnpm check'));
    writeFileSync(join(root, 'during.ts'), 'x');
    await finishCheck(nodeSystem, shellResult(root, 'pnpm check', 'PostToolUse'));
    const state = await checkState(nodeSystem, root);
    const text = readFileSync(statePath(), 'utf8');
    const record: unknown = JSON.parse(text);

    expect(state).toBe('stale');
    expect(record).toMatchObject({ result: 'passed' });
  });

  it.each([
    [
      'moved to the background',
      {
        ...FINISHED_BASH,
        backgroundTaskId: 'b1',
        timedOutAfterMs: 120_000,
      },
      'running',
    ],
    [
      'run in the background',
      {
        ...FINISHED_BASH,
        backgroundTaskId: 'b2',
      },
      'running',
    ],
    [
      'interrupted',
      {
        ...FINISHED_BASH,
        interrupted: true,
      },
      'failed',
    ],
    [
      'failed, as a managed hook sees it',
      'Exit code 1',
      'failed',
    ],
  ])('never records a pass for a check %s', async (_, response, expected) => {
    await startCheck(nodeSystem, shell('pnpm check'));
    await finishCheck(nodeSystem, shellResult(root, 'pnpm check', 'PostToolUse', response));
    const state = await checkState(nodeSystem, root);

    expect(state).toBe(expected);
  });

  it('records nothing for a project with no check script', async () => {
    writeManifest({});
    await runCheck('pnpm check');
    writeManifest({ scripts: { check: 'true' } });
    const state = await checkState(nodeSystem, root);

    expect(state).toBe('none');
  });

  it('records nothing when no tree can be built', async () => {
    writeFileSync(join(root, '.git/linteljs'), 'a file where the directory goes');
    await startCheck(nodeSystem, shell('pnpm check'));
    const state = readFileSync(join(root, '.git/linteljs'), 'utf8');
    expect(state).toBe('a file where the directory goes');
  });
});

describe('commitGateReason', () => {
  it.each([
    ['git commit -m x', 'not run on these files'],
    ['git -C . commit -m x', 'not run on these files'],
    ['git add a.ts && git commit', 'not run on these files'],
  ])('holds `%s` until the check passes', async (command, why) => {
    const reason = await commitGateReason(nodeSystem, shell(command));

    expect(reason).toContain(why);
    expect(reason).toContain('`pnpm check > /tmp/check.log 2>&1`');
  });

  it.each([
    'git -C {root} commit -m x',
    'git -c a.b=c -C / -C {root} commit',
    'cd {root} && git commit',
    'cd {root} && git add a.ts && git commit',
    'cd / && git -C {root} commit',
    'Set-Location {root} && git commit',
  ])('judges `%s` on the project it commits in, not the session\'s', async (template) => {
    const elsewhere = scratchDirectory('elsewhere');
    const command = template.replaceAll('{root}', root);
    const payload = {
      ...shell(command),
      cwd: elsewhere,
    };
    const held = await commitGateReason(nodeSystem, payload);
    await runCheck('pnpm check');
    const passed = await commitGateReason(nodeSystem, payload);
    rmSync(elsewhere, { recursive: true });

    expect(held).toContain('not run on these files');
    expect(passed).toBeUndefined();
  });

  it('reads a `-C` given as another option\'s value as that value', async () => {
    const reason = await commitGateReason(nodeSystem, {
      ...shell(`git --namespace -C -C ${basename(root)} commit`),
      cwd: dirname(root),
    });
    expect(reason).toContain('not run on these files');
  });

  it.each([
    ['cd ~ && git commit', '/'],
    ['cd ~/sub && git commit', '/'],
    ['cd sub~ && git commit', '{root}'],
  ])('reads a leading `~` in `%s` as the home directory, and no other', async (command, cwd) => {
    vi.stubEnv('HOME', root);
    mkdirSync(join(root, 'sub'));
    mkdirSync(join(root, 'sub~'));
    const reason = await commitGateReason(nodeSystem, {
      ...shell(command),
      cwd: cwd.replace('{root}', root),
    });
    expect(reason).toContain('not run on these files');
  });

  it.each([
    'cd /; git commit',
    'cd $() && git commit',
    'git commit -C HEAD',
  ])('judges `%s` where the session is', async (command) => {
    const reason = await commitGateReason(nodeSystem, shell(command));
    expect(reason).toContain('not run on these files');
  });

  it('says what allowing the commit skips, and how to run the check', async () => {
    const reason = await commitGateReason(nodeSystem, shell('git commit'));

    expect(reason).toBe('Commit held: `pnpm check` has not passed on these files (it has not run on these files). '
      + 'Allowing this commit skips the check. To pass it instead, run `pnpm check` on its own, or with its output '
      + 'redirected to a file outside the work tree '
      + '(`pnpm check > /tmp/check.log 2>&1`), and commit once it passes, from the work tree or after '
      + '`cd <dir> &&`, with leading `NAME=value` assignments or none. A run piped into another command or '
      + 'chained with one is not counted: its exit status is not the check\'s.');
  });

  it('names a run at the root to a shell in one project of a workspace, and that run counts', async () => {
    const source = workspaceProject();
    const commit = {
      ...shell('git commit'),
      cwd: source,
    };
    const reason = await commitGateReason(nodeSystem, commit);
    const run = `cd "${root}" && pnpm check`;

    await startCheck(nodeSystem, {
      ...shell(run),
      cwd: source,
    });

    await finishCheck(nodeSystem, shellResult(source, run, 'PostToolUse'));
    const passed = await commitGateReason(nodeSystem, commit);

    expect(reason).toContain(`run \`${run}\` on its own`);
    expect(reason).toContain(`(\`${run} > /tmp/check.log 2>&1\`)`);
    expect(reason).toContain('A run in one project of a workspace checks that project alone, so it is not counted.');
    expect(passed).toBeUndefined();
  });

  it('holds a call whose second commit is in a project not yet checked', async () => {
    await runCheck('pnpm check');
    const other = scratchDirectory('other');

    execFileSync('/usr/bin/git', [
      'init',
      '--quiet',
      other,
    ]);

    writeFileSync(join(other, 'package.json'), '{"scripts":{"check":"true"}}');
    const reason = await commitGateReason(nodeSystem, shell(`git commit && git -C ${other} commit`));
    rmSync(other, { recursive: true });

    expect(reason).toMatch(/^Commit held: `npm run check`/u);
    expect(reason).toContain(`run \`cd "${other}" && npm run check\` on its own`);
  });

  it('names a failed run', async () => {
    await runCheck('pnpm check', 'PostToolUseFailure');
    const reason = await commitGateReason(nodeSystem, shell('git commit'));
    expect(reason).toContain('it failed when it last ran');
  });

  it('names a run still going, and a pass the files have moved past', async () => {
    await startCheck(nodeSystem, shell('pnpm check'));
    const running = await commitGateReason(nodeSystem, shell('git commit'));
    await finishCheck(nodeSystem, shellResult(root, 'pnpm check', 'PostToolUse'));
    writeFileSync(join(root, 'later.ts'), 'x');
    const stale = await commitGateReason(nodeSystem, shell('git commit'));

    expect(running).toContain('it has not finished, or was stopped');
    expect(stale).toContain('files changed since it passed');
  });

  it.each([
    [
      'held without the opt-in, in a linked worktree',
      undefined,
      true,
      'not run on these files',
    ],
    [
      'held with the opt-in, in the main working tree',
      'off',
      false,
      'not run on these files',
    ],
    [
      'held with another value, in a linked worktree',
      'on',
      true,
      'not run on these files',
    ],
  ])('is %s', async (_label, value, linked, why) => {
    vi.stubEnv('LINTELJS_GATE_WORKTREES', value);
    const cwd = linked ? linkedWorktree() : root;
    const reason = await commitGateReason(nodeSystem, {
      ...shell('git commit -m x'),
      cwd,
    });

    expect(reason).toContain(why);
  });

  it('lets a linked worktree commit unheld once the project opts in', async () => {
    vi.stubEnv('LINTELJS_GATE_WORKTREES', 'off');
    const worktree = linkedWorktree();
    const reason = await commitGateReason(nodeSystem, {
      ...shell('git commit -m x'),
      cwd: worktree,
    });
    const project = await projectOf(nodeSystem, worktree);

    expect(reason).toBeUndefined();
    expect(project?.linked).toBe(true);
  });

  it('lets a commit through once the check passed on the same files', async () => {
    await runCheck('pnpm check');
    const reason = await commitGateReason(nodeSystem, shell('git commit -m x'));
    expect(reason).toBeUndefined();
  });

  it('holds a commit when no tree can be built to vouch for markdown', async () => {
    writeFileSync(join(root, '.git/linteljs'), 'a file where the directory goes');
    const reason = await commitGateReason(nodeSystem, shell('git commit -m x'));
    expect(reason).toContain('not run on these files');
  });

  it('lets markdown through unchecked, against HEAD or the last pass, and holds it beside code', async () => {
    git('add', 'package.json');
    git('-c', 'user.name=x', '-c', 'user.email=x@x', 'commit', '--quiet', '-m', 'x');
    writeFileSync(join(root, 'README.md'), 'x');
    const sinceHead = await commitGateReason(nodeSystem, shell('git commit'));
    writeFileSync(join(root, 'a.ts'), 'x');
    const beside = await commitGateReason(nodeSystem, shell('git commit'));
    await runCheck('pnpm check');
    writeFileSync(join(root, 'notes.md'), 'x');
    const sincePass = await commitGateReason(nodeSystem, shell('git commit'));

    expect(sinceHead).toBeUndefined();
    expect(beside).toContain('not run on these files');
    expect(sincePass).toBeUndefined();
  });

  it('lets a commit through unchecked when no file differs from HEAD', async () => {
    git('add', 'package.json');
    git('-c', 'user.name=x', '-c', 'user.email=x@x', 'commit', '--quiet', '-m', 'x');
    const reason = await commitGateReason(nodeSystem, shell('git commit --allow-empty'));

    expect(reason).toBeUndefined();
  });

  it('lets markdown through against HEAD after a pass on code since taken out', async () => {
    git('add', 'package.json');
    git('-c', 'user.name=x', '-c', 'user.email=x@x', 'commit', '--quiet', '-m', 'x');
    writeFileSync(join(root, 'a.ts'), 'x');
    await runCheck('pnpm check');
    rmSync(join(root, 'a.ts'));
    writeFileSync(join(root, 'README.md'), 'x');
    const reason = await commitGateReason(nodeSystem, shell('git commit'));

    expect(reason).toBeUndefined();
  });

  it('holds markdown added since a failed run on code', async () => {
    writeFileSync(join(root, 'a.ts'), 'x');
    await runCheck('pnpm check', 'PostToolUseFailure');
    writeFileSync(join(root, 'README.md'), 'x');
    const reason = await commitGateReason(nodeSystem, shell('git commit'));

    expect(reason).toContain('it failed when it last ran');
  });

  it('names `npm run check` for an npm project', async () => {
    writeManifest({ scripts: { check: 'true' } });
    const reason = await commitGateReason(nodeSystem, shell('git commit'));
    expect(reason).toMatch(/^Commit held: `npm run check` has not passed/u);
  });

  it.each([
    'git status',
    'git log --grep commit',
    'echo git commit',
    'echo commit',
    'git -C',
    'git commit -m "open',
  ])('passes `%s`, which commits nothing', async (command) => {
    const reason = await commitGateReason(nodeSystem, shell(command));
    expect(reason).toBeUndefined();
  });

  it('passes a commit outside a checked project, and one from another host', async () => {
    const copilot = await commitGateReason(nodeSystem, {
      cwd: root,
      toolName: 'bash',
      toolArgs: '{"command":"git commit"}',
    });
    writeManifest({});
    const unchecked = await commitGateReason(nodeSystem, shell('git commit'));

    expect(copilot).toBeUndefined();
    expect(unchecked).toBeUndefined();
  });

  it('reads the working directory from the process when the payload names none', async () => {
    const reason = await commitGateReason(nodeSystem, { tool_input: { command: 'git commit' } });
    const named = await commitGateReason(nodeSystem, {
      cwd: process.cwd(),
      tool_input: { command: 'git commit' },
    });

    expect(reason).toBe(named);
  });
});
