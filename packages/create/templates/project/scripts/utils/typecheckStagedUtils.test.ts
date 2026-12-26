import { existsSync } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execPath } from 'node:process';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { typecheckStaged } from './typecheckStagedUtils.ts';

interface RunResult {
  code: number;
  logged: string;
}

let cwd = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-typecheck-');
  cwd = await mkdtemp(prefix);
});

afterEach(async () => {
  vi.restoreAllMocks();

  await rm(cwd, {
    recursive: true,
    force: true,
  });
});

// A command that prints this text and fails, standing in for tsc.
const failingWith = async (output: string): Promise<string> => {
  const path = join(cwd, 'output.txt');
  await writeFile(path, output, 'utf8');

  const script = "process.stdout.write(require('node:fs').readFileSync(process.argv[1], 'utf8')); process.exitCode = 2";

  return `"${execPath}" -e "${script}" "${path}"`;
};

const run = (staged: string[], command: string): RunResult => {
  const errors = vi.spyOn(console, 'error')
    .mockReturnValue();
  const code = typecheckStaged(staged, command);

  const result: RunResult = {
    code,
    logged: errors.mock.calls
      .flat()
      .join('\n'),
  };

  return result;
};

describe('typecheckStaged', () => {
  it('runs nothing when nothing is staged', () => {
    const sentinel = join(cwd, 'invoked.txt');
    const command = `"${execPath}" -e "require('node:fs').writeFileSync(process.argv[1], '')" "${sentinel}"`;

    const { code } = run([], command);

    expect(code).toBe(0);
    const invoked = existsSync(sentinel);
    expect(invoked).toBe(false);
  });

  it('passes when the typecheck passes', () => {
    const { code } = run(['src/clean.ts'], `"${execPath}" -e ""`);
    expect(code).toBe(0);
  });

  it('reports the errors in a staged file, and no line without one', async () => {
    const output = [
      'src/broken.ts(1,14): error TS2322: wrong',
      'src/other.ts(1,1): error TS2322: elsewhere',
      'src/broken.ts: a line with no diagnostic',
      'src/broken.ts(2,3): error TS2304: missing',
      '',
    ].join('\n');
    const command = await failingWith(output);

    const { code, logged } = run(['src/broken.ts'], command);

    expect(code).toBe(1);

    const errors = [
      '[ERROR] Type errors in staged files:',
      'src/broken.ts(1,14): error TS2322: wrong',
      'src/broken.ts(2,3): error TS2304: missing',
    ].join('\n');
    expect(logged).toBe(errors);
  });

  it.each([
    ['tsc', 'src/a.ts(12,14): error TS2322: wrong'],
    [
      'tsc --pretty',
      '\u001b[96msrc/a.ts\u001b[0m:\u001b[93m12\u001b[0m:\u001b[93m14\u001b[0m'
      + ' - \u001b[91merror\u001b[0m\u001b[90m TS2322: \u001b[0mwrong',
    ],
    [
      'astro check',
      '\u001b[96msrc/a.ts\u001b[0m:\u001b[93m12\u001b[0m:\u001b[93m14\u001b[0m'
      + ' - \u001b[91merror\u001b[0m\u001b[90m ts(2322): \u001b[0mwrong',
    ],
    [
      'ngc in a template',
      '\u001b[96msrc/a.ts\u001b[0m:\u001b[93m12\u001b[0m:\u001b[93m14\u001b[0m'
      + ' - \u001b[91merror\u001b[0m\u001b[90m NG8002: \u001b[0mwrong\n\n'
      + '  \u001b[96msrc/b.ts\u001b[0m:\u001b[93m5\u001b[0m:\u001b[93m16\u001b[0m\n'
      + '    Error occurs in the template of component A.',
    ],
    ['svelte-check', `${resolve('src/a.ts')}:12:14\nError: wrong (ts)\nexport const value`],
    ['svelte-check on Windows', `${resolve('src/a.ts')}:12:14\r\nError: wrong (ts)\r\nexport const value\r\n`],
    [
      'svelte-check in colour',
      `${resolve('.')}/\u001b[32msrc/a.ts\u001b[39m:12:14\n\u001b[31mError\u001b[39m: wrong (ts)`,
    ],
    ['svelte-check --fail-on-warnings', `${resolve('src/a.ts')}:12:14\nWarn: wrong (svelte)`],
    ['svelte-check under Claude Code', '1798282312680 ERROR "src/a.ts" 12:14 "wrong"'],
    ['the same with --fail-on-warnings', '1798282312680 WARNING "src/a.ts" 12:14 "wrong"'],
  ])('knows the file an error of %s is in', async (_checker, output) => {
    const command = await failingWith(`${output}\n`);

    const staged = run(['src/a.ts'], command);
    const unstaged = run(['src/b.ts'], command);

    expect(staged.code).toBe(1);
    expect(staged.logged).toContain('wrong');
    expect(unstaged.code).toBe(0);
  });

  it('finds an error below a parent folder named src', async () => {
    const file = join(cwd, 'src/app/src/a.ts');
    const command = await failingWith(`${file}(1,1): error TS2322: wrong\n`);

    const { code } = run([file], command);

    expect(code).toBe(1);
  });

  it('does not take the same path in another project for the staged file', async () => {
    const command = await failingWith('src/a.ts(1,1): error TS2322: elsewhere\n');

    const { code } = run([resolve('../other/src/a.ts')], command);

    expect(code).toBe(0);
  });

  it('knows a file by two names of its folder', async () => {
    const real = join(cwd, 'real');
    const linked = join(cwd, 'linked');
    await mkdir(real);
    await writeFile(join(real, 'a.ts'), '', 'utf8');
    await symlink(real, linked, 'junction');
    const command = await failingWith(`${join(linked, 'a.ts')}(1,1): error TS2322: wrong\n`);

    const { code } = run([join(real, 'a.ts')], command);

    expect(code).toBe(1);
  });

  it.each([
    ['cannot run', 'npm error code EBADDEVENGINES\n'],
    ['starts each line with a name of its own', '[web] 1798282312680 ERROR "src/a.ts" 1:14 "wrong"\n'],
    ['stops at its config', "error TS5083: Cannot read file 'tsconfig.base.json'.\n"],
  ])('fails with the output of a command that %s', async (_reason, output) => {
    const command = await failingWith(output);

    const { code, logged } = run(['src/a.ts'], command);

    expect(code).toBe(1);
    expect(logged).toBe(`[ERROR] \`${command}\` failed and named no file:\n${output.trim()}`);
  });

  it('reads an output of any length', async () => {
    const elsewhere = 'src/other.ts(1,1): error TS2322: elsewhere\n'.repeat(30000);
    const command = await failingWith(`${elsewhere}src/a.ts(1,1): error TS2322: wrong\n`);

    const { code } = run(['src/a.ts'], command);

    expect(code).toBe(1);
  });

  it('reports an error in any one of several staged files', async () => {
    const command = await failingWith('src/a.ts(1,1): error TS2322: wrong\n');

    const { code } = run(['src/a.ts', 'src/b.ts'], command);

    expect(code).toBe(1);
  });

  it('trusts a passing exit status over what the command prints', () => {
    const command = `"${execPath}" -e "console.log('src/a.ts(1,1): error TS2322: wrong')"`;

    const { code } = run(['src/a.ts'], command);

    expect(code).toBe(0);
  });

  it('passes when every error belongs to an unstaged file', async () => {
    const command = await failingWith('src/other.ts(1,1): error TS2322: elsewhere\n');

    const { code, logged } = run(['src/clean.ts'], command);

    expect(code).toBe(0);
    expect(logged).toBe('');
  });
});
