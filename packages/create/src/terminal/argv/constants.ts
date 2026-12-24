import { type ParseArgsOptionsConfig } from 'node:util';

export const USAGE_WIDTH = 100;

// The answer lines go between the two halves, built from the manifest when the usage is printed.
export const USAGE_HEAD = `@linteljs/create [name] [options]
@linteljs/create sync [options]

  --existing        run in this directory, which already exists, rather than making <name>/; it writes
                    the tooling and never the starter, in a single repo, so it asks no layout;
                    a 1.x lintel.config.json is not read: answer again, then delete it
  --no-install      skip the install
  --yes, -y         accept the defaults, ask nothing; sync: accept every step
  --add <name>      in a monorepo's root: write one more project, record it in linteljs.config.json
                    and install it; it takes the project answers;
                    sync --add is the same run
  --project <name>  open a monorepo project (repeatable); the project answers after it apply
                    to it alone
  --version, -v
  --help, -h

Answers, for a run that asks nothing (unset ones take the defaults):
`;

export const USAGE_TAIL = `
A list is comma-separated or the flag repeated.

Without a terminal, create needs --yes or an answer flag; a name alone exits 1.
With no name a terminal run asks for one, and any other takes the directory's.

sync, run in the root of a workspace linteljs wrote, rewrites plugins/linteljs/ and
the agent files without asking. It asks before each of: the @linteljs/* versions
in package.json, the lint dependencies missing or behind, and an ESLint config that
differs, which it backs up first; a missing one is written. Without a terminal these
need --yes. Run it through the project's own manager:
pnpm dlx, npx, yarn dlx or bunx @linteljs/create sync.
`;

export const ADD_BESIDE_PROJECT = '--add writes one project into an existing monorepo, so it takes no --project.';

export const EXISTING_BESIDE_SYNC = '--existing belongs to create: sync runs in an existing workspace already.';

export const EXISTING_BESIDE_ADD
  = '--add writes one more project into a monorepo, and --existing runs in a single repo.';

export const EXISTING_LAYOUT = '--existing runs in a single repo; create a monorepo in a new directory.';

export const PROJECT_NEEDS_MONOREPO = '--project opens a monorepo project, so it takes no --layout single.';

export const PROJECT_NAME_RULE
  = "a valid npm package name, scoped as @scope/name or not: lowercase letters, digits, '.', '-' and '_' only, "
    + 'each part starting with a letter or digit, at most 214 characters, and not a reserved npm name';

export const PROJECT_DIR_NAME_RULE
  = 'kebab-case (lowercase letters and digits, single dashes between), at most 214 characters, unique, '
    + 'and not the root package name <name>-workspace';

// The directory under packages/ and the package name both, so no scope.
export const PACKAGE_NAME_RULE
  = "an unscoped npm package name: lowercase letters, digits, '.', '-' and '_' only, starting with a letter or "
    + 'digit, at most 214 characters, and not a reserved npm name';

// npm's own ceiling on a package name.
export const MAX_PROJECT_NAME_LENGTH = 214;

export const NPM_NAME_PATTERN = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;

export const RESERVED_PROJECT_NAMES = new Set(['favicon.ico', 'node_modules']);

// `parseArgs` has no `--no-` negation, so the flag is declared under its literal name.
export const CLI_OPTIONS = {
  'add': { type: 'string' },
  'existing': {
    type: 'boolean',
    default: false,
  },
  'project': { type: 'string' },
  'no-install': {
    type: 'boolean',
    default: false,
  },
  'yes': {
    type: 'boolean',
    short: 'y',
    default: false,
  },
  'help': {
    type: 'boolean',
    short: 'h',
    default: false,
  },
  'version': {
    type: 'boolean',
    short: 'v',
    default: false,
  },
} satisfies ParseArgsOptionsConfig;
