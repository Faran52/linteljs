import {
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import { type CatalogOf, catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { manifestReader, type Question } from '@choices/read/manifest/manifestReader';
import { targetsOf } from '@choices/utils/shellUtils';
import { TEMPLATES_ROOT } from '@disk';

import {
  argumentError,
  type CliOptions,
  packageVersion,
  parseCliArgs,
  projectNameError,
  usage,
} from './argv';
import { CLI_OPTIONS } from './constants';

const DIRECTORY_RULE = [
  'kebab-case (lowercase letters and digits, single dashes between), scoped as @scope/name or not,',
  'at most 214 characters, and not the root package name <name>-workspace',
].join(' ');
const PROJECT_RULE = [
  'Project name must be a valid npm package name, scoped as @scope/name or not:',
  "lowercase letters, digits, '.', '-' and '_' only, each part starting with a letter or digit,",
  'at most 214 characters, and not a reserved npm name.',
].join(' ');
const OPTION_FLAGS = Object.keys(CLI_OPTIONS);

let questions: Question[] = [];
let catalogOf: CatalogOf;

beforeAll(async () => {
  questions = await manifestReader();
  catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targetsOf(questions));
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

    expect(options).toStrictEqual({
      command: 'create',
      name: '',
      answers: {},
      projects: [],
      strayFlags: [],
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

  it('asks nothing of a run that names a project and answers nothing else', () => {
    const { yes, answers } = parsed('--project', 'web');

    expect(yes).toBe(true);
    expect(answers).toEqual({});
  });

  it('keeps a project answer before the first --project as a stray', () => {
    const options = parsed('--target', 'next', '--project', 'web');

    expect(options.strayFlags).toEqual(['--target']);
    expect(options.answers).toEqual({});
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
      '--add writes one project into an existing workspace, so it takes no --project.',
    ],
    [
      ['--layout', 'single'],
      "--layout beside --add: linteljs.config.json records the workspace's answers.",
    ],
    [
      ['shop'],
      '--add runs in the workspace root and takes no other name: shop',
    ],
    [
      [
        '--type-safety',
        'strict',
        '--plugins',
        '',
        '--target',
        'next',
      ],
      "--type-safety, --plugins beside --add: linteljs.config.json records the workspace's answers.",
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

  it.each([
    [[
      '--layout',
      'single',
      '--project',
      'web',
    ]],
    [[
      '--project',
      'web',
      '--layout',
      'single',
    ]],
  ])('refuses a single layout with %j', (argv) => {
    const error = errorOf('shop', ...argv);

    expect(error).toBe('--project opens a monorepo project, so it takes no --layout single.');
  });

  it.each([
    ['--layout', 'single'],
    [
      '--layout',
      'monorepo',
      '--project',
      'web',
    ],
  ])('passes %s %s', (...argv) => {
    const error = errorOf('shop', ...argv);

    expect(error).toBeUndefined();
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
    expect(refused).toBe('A workspace holds 1 to 20 projects, not 21.');
  });

  it.each([
    [['--project', 'Web'], 'Web'],
    [['--project', '@me/Ui'], '@me/Ui'],
    [['--project', '@me/../ui'], '@me/../ui'],
    [[
      'my-app',
      '--project',
      'my-app-workspace',
    ], 'my-app-workspace'],
  ])('refuses the project name in %j', (argv, name) => {
    const error = errorOf(...argv);

    expect(error).toBe(`Project name ${name} must be ${DIRECTORY_RULE}.`);
  });

  it('takes scoped projects beside unscoped ones', () => {
    const error = errorOf('shop', '--project', 'web', '--project', '@me/ui', '--project', '@you/core');

    expect(error).toBeUndefined();
  });

  it.each([
    [
      'web',
      'web',
      'web',
    ],
    [
      '@a/ui',
      '@b/ui',
      'ui',
    ],
    [
      'ui',
      '@me/ui',
      'ui',
    ],
  ])('refuses %s beside %s, which have one folder name', (first, second, folder) => {
    const error = errorOf('--project', first, '--project', 'admin', '--project', second);

    expect(error).toBe(`Projects ${first} and ${second} would share the folder name ${folder}.`);
  });

  it('refuses a bad sync --add name, and any other argument', () => {
    const bad = errorOf('sync', '--add', 'Ui');
    const stray = errorOf('sync', 'shop', '--add', 'ui');

    expect(bad).toBe(`Project name Ui must be ${DIRECTORY_RULE}.`);
    expect(stray).toBe('Unexpected argument: shop');
  });

  it('takes a scoped --add name', () => {
    const error = errorOf('--add', '@scope/ui');

    expect(error).toBeUndefined();
  });

  it('refuses an --add name that is no directory name', () => {
    const error = errorOf('--add', 'u.i');

    expect(error).toBe(`Project name u.i must be ${DIRECTORY_RULE}.`);
  });

  it('refuses an invalid project name', () => {
    const error = errorOf('Bad');

    expect(error).toBe(PROJECT_RULE);
  });
});

describe('projectNameError', () => {
  it('refuses an empty name, which no argument gives but a prompt can', () => {
    const empty = projectNameError('');
    const given = projectNameError('@acme/app');

    expect(empty).toMatch(/^Project name must be/u);
    expect(given).toBeUndefined();
  });
});

describe('usage', () => {
  it('lists the flags around one line per answer flag', () => {
    const text = usage(questions, catalogOf);

    expect(text).toMatch(/^@linteljs\/create \[name\] \[options\]\n@linteljs\/create sync \[options\]\n/u);
    expect(text).toMatch(/\npnpm dlx, npx, yarn dlx or bunx @linteljs\/create sync\.\n$/u);
    expect(text).toMatch(/--type-safety <value>\s+\S.* \(workspace\)$/mu);
    expect(text).toMatch(/--styling <value>\s+\S.* \(not on typescript\)$/mu);
  });
});

describe('usage, on the options that answer nothing', () => {
  it.each(OPTION_FLAGS)('lists --%s', (option) => {
    const text = usage(questions, catalogOf);

    expect(text).toContain(`  --${option}`);
  });
});

describe('packageVersion', () => {
  it('reads the version of the package', () => {
    const version = packageVersion();

    expect(version).toMatch(/^\d+\.\d+\.\d+/u);
  });
});
