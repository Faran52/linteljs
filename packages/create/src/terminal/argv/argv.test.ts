import {
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import { manifestReader, type Question } from '@choices/read/manifest/manifestReader';

import {
  argumentError,
  type CliOptions,
  packageVersion,
  parseCliArgs,
  usage,
} from './argv';
import {
  ADD_BESIDE_PROJECT,
  EXISTING_BESIDE_ADD,
  EXISTING_BESIDE_SYNC,
  EXISTING_LAYOUT,
  PROJECT_DIR_NAME_RULE,
  PROJECT_NEEDS_MONOREPO,
  USAGE_HEAD,
  USAGE_TAIL,
} from './constants';

let questions: Question[] = [];

beforeAll(async () => {
  questions = await manifestReader();
});

const parsed = (...argv: string[]): CliOptions => {
  return parseCliArgs(argv, questions);
};

const errorOf = (...argv: string[]): string | undefined => {
  const options = parsed(...argv);

  return argumentError(options);
};

describe('parseCliArgs', () => {
  it('defaults every option with no arguments', () => {
    const options = parsed();

    expect(options).toEqual({
      command: 'create',
      name: '',
      answers: {},
      projects: [],
      strayFlags: [],
      existing: false,
      workspaceFlags: [],
      unexpectedArguments: [],
      yes: false,
      install: true,
      help: false,
      version: false,
    });
  });

  it('takes the first positional as the name and keeps the rest', () => {
    const options = parsed('my-app', 'extra', 'more');

    expect(options.name).toBe('my-app');
    expect(options.unexpectedArguments).toEqual(['extra', 'more']);
  });

  it('takes a first positional of sync as the command, which has no name', () => {
    const options = parsed('sync', 'extra');

    expect(options.command).toBe('sync');
    expect(options.name).toBe('');
    expect(options.unexpectedArguments).toEqual(['extra']);
  });

  it.each([
    ['--yes', 'yes'],
    ['-y', 'yes'],
    ['--help', 'help'],
    ['-h', 'help'],
    ['--version', 'version'],
    ['-v', 'version'],
  ] satisfies [string, keyof CliOptions][])('sets %s', (flag, key) => {
    const options = parsed(flag);

    expect(options[key]).toBe(true);
  });

  it('takes no answer flag of a sync for --yes', () => {
    const flagged = parsed('sync', '--target', 'next');
    const accepted = parsed('sync', '--yes');

    expect(flagged.yes).toBe(false);
    expect(accepted.yes).toBe(true);
  });

  it('reads sync --add as create --add', () => {
    const argv = [
      '--add',
      'ui',
      '--target',
      'expo',
    ];
    const synced = parsed('sync', ...argv);
    const created = parsed(...argv);

    expect(synced).toEqual({
      ...created,
      command: 'sync',
    });

    expect(synced.yes).toBe(true);
  });

  it('skips the install on --no-install', () => {
    const options = parsed('--no-install');

    expect(options.install).toBe(false);
  });

  it('takes the project --add names', () => {
    const options = parsed('--add', 'ui');

    expect(options.add).toBe('ui');
  });

  it('answers from an answer flag, which accepts the defaults for the rest', () => {
    const options = parsed('--target', 'next', '--type-safety', 'strict');

    expect(options.answers).toEqual({
      target: 'next',
      typeSafety: 'strict',
    });

    expect(options.yes).toBe(true);
  });

  it('reads a list comma-separated or repeated, and an empty one as none', () => {
    const listed = parsed('--agents', 'claude,codex', '--agents', 'cursor', '--languages', '');

    expect(listed.answers).toEqual({
      agents: [
        'claude',
        'codex',
        'cursor',
      ],
      languages: [],
    });
  });

  it('throws on an unknown flag', () => {
    expect(() => {
      return parsed('--skip', 'lint');
    }).toThrow(/--skip/u);
  });

  it('throws on a string flag with no value', () => {
    expect(() => {
      return parsed('--add');
    }).toThrow(/--add/u);
  });

  it('groups each project its own answers, and keeps the workspace ones on the workspace', () => {
    const options = parsed(
      '--project',
      'web',
      '--target',
      'next',
      '--agents',
      'claude',
      '--project',
      'lib',
      '--target',
      'typescript',
      '--languages',
      'en,de',
    );

    expect(options.answers).toEqual({
      layout: 'monorepo',
      agents: ['claude'],
    });

    expect(options.projects).toEqual([
      {
        name: 'web',
        answers: { target: 'next' },
      },
      {
        name: 'lib',
        answers: {
          target: 'typescript',
          languages: ['en', 'de'],
        },
      },
    ]);

    expect(options.strayFlags).toEqual([]);
  });

  it('keeps a project answer before the first --project as a stray', () => {
    const options = parsed('--target', 'next', '--project', 'web');

    expect(options.strayFlags).toEqual(['--target']);
    expect(options.answers).toEqual({ layout: 'monorepo' });
  });
});

describe('argumentError', () => {
  it('passes a run with no arguments', () => {
    const error = errorOf();

    expect(error).toBeUndefined();
  });

  it('passes a well-formed run', () => {
    const error = errorOf('my-app', '--project', 'web', '--project', 'lib');

    expect(error).toBeUndefined();
  });

  it('passes an --add with its project answers', () => {
    const error = errorOf('--add', 'ui', '--target', 'expo', '--languages', 'en');

    expect(error).toBeUndefined();
  });

  it.each([
    [
      ['--project', 'web'],
      ADD_BESIDE_PROJECT,
    ],
    [
      ['shop'],
      '--add runs in the workspace root and takes no other name: shop',
    ],
    [
      [
        '--layout',
        'monorepo',
        '--type-safety',
        'strict',
        '--target',
        'next',
      ],
      "--layout, --type-safety beside --add: linteljs.config.json records the workspace's answers.",
    ],
    [
      [
        '--agents',
        '',
        '--plugins',
        'ponytail',
      ],
      "--agents, --plugins beside --add: linteljs.config.json records the workspace's answers.",
    ],
  ])('refuses %j beside --add', (argv, message) => {
    const error = errorOf('--add', 'ui', ...argv);

    expect(error).toBe(message);
  });

  it.each([
    [['a', 'b'], 'Unexpected argument: b'],
    [[
      'a',
      'b',
      'c',
    ], 'Unexpected arguments: b, c'],
  ])('names the unexpected arguments in %j', (argv, message) => {
    const error = errorOf(...argv);

    expect(error).toBe(message);
  });

  it('refuses a project flag before the first --project', () => {
    const error = errorOf('--target', 'next', '--languages', 'en', '--project', 'web');

    expect(error).toBe("--target, --languages before the first --project: a project's flags follow its --project.");
  });

  it('takes --existing with the answers of a single repo', () => {
    const { existing } = parsed('--existing', '--target', 'next');
    const error = errorOf('--existing', '--target', 'next', '--layout', 'single');

    expect(existing).toBe(true);
    expect(error).toBeUndefined();
  });

  it.each([
    [['sync', '--existing'], EXISTING_BESIDE_SYNC],
    [[
      '--existing',
      '--add',
      'ui',
    ], EXISTING_BESIDE_ADD],
    [[
      '--existing',
      '--layout',
      'monorepo',
    ], EXISTING_LAYOUT],
    [[
      '--existing',
      '--project',
      'web',
    ], EXISTING_LAYOUT],
    [['my-app', '--existing'], '--existing runs in this directory and takes no name: my-app'],
  ])('refuses %j', (argv, message) => {
    const error = errorOf(...argv);

    expect(error).toBe(message);
  });

  it('refuses --project with --layout single', () => {
    const error = errorOf('--project', 'web', '--layout', 'single');

    expect(error).toBe(PROJECT_NEEDS_MONOREPO);
  });

  it('takes 20 projects and refuses one more', () => {
    const flags = Array.from({ length: 21 }, (_, index) => {
      const flag = ['--project', `app-${String(index)}`];

      return flag;
    });
    const twenty = flags
      .slice(0, 20)
      .flat();
    const passed = errorOf(...twenty);
    const refused = errorOf(...flags.flat());

    expect(passed).toBeUndefined();
    expect(refused).toBe('A monorepo holds 1 to 20 projects, not 21.');
  });

  it.each([
    [['--project', 'Web']],
    [[
      '--project',
      'web',
      '--project',
      'web',
    ]],
    [[
      'my-app',
      '--project',
      'my-app-workspace',
    ]],
  ])('refuses the project name in %j', (argv) => {
    const error = errorOf(...argv);

    expect(error).toMatch(PROJECT_DIR_NAME_RULE);
  });

  it('refuses a bad sync --add name, and any other argument', () => {
    const scoped = errorOf('sync', '--add', '@scope/ui');
    const stray = errorOf('sync', 'shop', '--add', 'ui');

    expect(scoped).toMatch(/^Package name must be/u);
    expect(stray).toBe('Unexpected argument: shop');
  });

  it('refuses a scoped --add name', () => {
    const error = errorOf('--add', '@scope/ui');

    expect(error).toMatch(/^Package name must be an unscoped npm package name/u);
  });

  it('refuses an --add name that is no directory name', () => {
    const error = errorOf('--add', 'u.i');

    expect(error).toBe(`Project name u.i must be ${PROJECT_DIR_NAME_RULE}.`);
  });

  it('refuses an invalid project name', () => {
    const error = errorOf('Bad');

    expect(error).toMatch(/^Project name must be a valid npm package name/u);
  });
});

describe('usage', () => {
  it('lists the flags around one line per answer flag', () => {
    const text = usage(questions);

    const opens = text.startsWith(USAGE_HEAD);
    const closes = text.endsWith(USAGE_TAIL);

    expect(opens).toBe(true);
    expect(closes).toBe(true);
    expect(text).toMatch(/--type-safety <value>\s+\S.* \(workspace\)$/mu);
  });
});

describe('packageVersion', () => {
  it('reads the version of the package', () => {
    const version = packageVersion();

    expect(version).toMatch(/^\d+\.\d+\.\d+/u);
  });
});
