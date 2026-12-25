import {
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { scriptedPrompter } from '@mocks/scriptedPrompter';
import { silentPrinter } from '@mocks/silentPrinter';
import {
  afterEach,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';

import { manifestReader } from '@choices/read/manifest/manifestReader';
import { filesUnder } from '@disk';

import { main } from '../main/main';
import { type MainDeps } from '../types';

import { syncRun } from './syncRun';

vi.mock('@spawns', () => {
  const error = new Error('git is stubbed');
  const missing = { error };
  const spawns = {
    gitSpawn: vi.fn(() => {
      return missing;
    }),
    nodeSpawn: vi.fn(),
    packageManagerSpawn: vi.fn(),
    runSpawn: vi.fn(),
  };

  return spawns;
});

const questions = await manifestReader();

const UP_TO_DATE = 'Everything is already up to date.';

const LINT_CONFIG = /("@linteljs\/eslint-config": ")[^"]+"/u;

let parent = '';
let root = '';

const depsOf = (overrides: Partial<MainDeps> = {}): MainDeps => {
  const deps: MainDeps = {
    prompter: scriptedPrompter().prompter,
    printer: silentPrinter(),
    cwd: root,
    isTerminal: true,
    ...overrides,
  };

  return deps;
};

const noticesOf = ({ printer }: MainDeps): string[] => {
  return vi.mocked(printer.notice)
    .mock.calls
    .flat();
};

const textAt = async (path: string): Promise<string> => {
  return await readFile(join(root, path), 'utf8');
};

const replaceIn = async (path: string, from: RegExp | string, to: string): Promise<string> => {
  const text = await textAt(path);
  const edited = text.replace(from, to);

  await writeFile(join(root, path), edited);

  return edited;
};

const textsUnder = async (): Promise<Map<string, string>> => {
  const files = await filesUnder(root);
  const reads = files
    .map(async (file) => {
      const text = await textAt(file);
      const entry: [string, string] = [file, text];

      return entry;
    });
  const entries = await Promise.all(reads);

  return new Map(entries);
};

const changedBetween = (before: Map<string, string>, after: Map<string, string>): string[] => {
  const paths = [...new Set([...before.keys(), ...after.keys()])];

  return paths
    .filter((path) => {
      return before.get(path) !== after.get(path);
    });
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-sync-');

  parent = await mkdtemp(prefix);
  root = join(parent, 'shop');
  vi.stubEnv('npm_config_user_agent', 'npm/12.0.0 node/v26.0.0 darwin arm64');

  await main([
    'shop',
    '--no-install',
    '--agents',
    'claude-code,cursor',
    '--project',
    'web',
    '--target',
    'next',
    '--project',
    'core',
    '--target',
    'typescript',
  ], depsOf({ cwd: parent }));
});

afterEach(async () => {
  vi.unstubAllEnvs();

  await rm(parent, {
    recursive: true,
    force: true,
  });
});

it('writes nothing where everything is current', async () => {
  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const notices = noticesOf(deps);

  expect(after).toStrictEqual(before);
  expect(notices).toStrictEqual([UP_TO_DATE]);
});

it('rewrites the plugin and the agent files of every project, names each, and leaves every other edit', async () => {
  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');
  await replaceIn('AGENTS.md', /^/u, 'Mine.\n\n');
  await replaceIn('apps/web/AGENTS.md', 'linteljs:begin -->', 'linteljs:begin -->\nstale');
  await replaceIn('packages/core/package.json', '"scripts": {', '"scripts": {\n    "mine": "echo mine",');
  await writeFile(join(root, 'apps/web/tsconfig.json'), 'edited\n');
  await writeFile(join(root, 'apps/web/CLAUDE.md'), 'edited\n');
  await replaceIn('linteljs.config.json', /\n\s*/gu, ' ');

  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const changed = changedBetween(before, after);
  const notices = noticesOf(deps);
  const agentsMd = await textAt('AGENTS.md');

  expect(changed).toHaveLength(2);
  expect(changed).toEqual(expect.arrayContaining(['plugins/linteljs/hooks/hooks.json', 'apps/web/AGENTS.md']));
  expect(notices).toHaveLength(2);
  expect(notices).toContain('Wrote plugins/linteljs/hooks/hooks.json');
  expect(notices).toContain('Wrote apps/web/AGENTS.md');
  expect(agentsMd).toMatch(/^Mine\./u);
});

it('deletes the files of an agent the config no longer names, and names each', async () => {
  await replaceIn('linteljs.config.json', /,\s*"cursor"/u, '');

  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const removed = [...before.keys()]
    .filter((path) => {
      return !after.has(path);
    });
  const notices = noticesOf(deps);
  const unnamed = removed
    .filter((path) => {
      return !notices.includes(`Removed ${path}: linteljs no longer writes it`);
    });
  const misnamed = removed
    .filter((path) => {
      return notices.includes(`Wrote ${path}`);
    });

  expect(removed).toContain('.cursor/hooks.json');
  expect(removed).toContain('.cursor/rules/linteljs-testing.next.mdc');
  expect(unnamed).toStrictEqual([]);
  expect(misnamed).toStrictEqual([]);
});

// One step behind in each manifest, and a lint config of the project's own.
const fallBehind = async (): Promise<void> => {
  await replaceIn('apps/web/package.json', LINT_CONFIG, '$1^1.0.0"');
  await replaceIn('packages/core/package.json', / {4}"jiti": "[^"]+",\n/u, '');
  await replaceIn('package.json', LINT_CONFIG, '$1^1.0.0"');
  await writeFile(join(root, 'packages/core/eslint.config.js'), 'mine\n');
  await writeFile(join(root, 'eslint.config.ts'), 'mine\n');
};

const STEPS = [
  'apps/web: Update them in package.json?',
  'packages/core: Add or update them in package.json?',
  'Move packages/core/eslint.config.js to packages/core/eslint.config.js.bak and write packages/core/eslint.config.ts?',
  'Update them in package.json?',
  'Move eslint.config.ts to eslint.config.ts.bak and write eslint.config.ts?',
];

it('brings every project and the root back to the planned files on yes, and settles', async () => {
  const planned = await textsUnder();

  await fallBehind();

  const accepted = STEPS
    .map((step) => {
      const answer: [string, string[]] = [step, ['yes']];

      return answer;
    });
  const answers = Object.fromEntries(accepted);
  const { prompter, messages } = scriptedPrompter(answers);
  const deps = depsOf({ prompter });

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const changed = changedBetween(planned, after);
  const notices = noticesOf(deps);
  const backup = await textAt('eslint.config.ts.bak');
  const reported = notices.slice(STEPS.length);

  expect(messages).toStrictEqual(STEPS);
  expect(deps.printer.stage).toHaveBeenLastCalledWith('Write');
  expect(changed).toHaveLength(2);
  expect(changed).toEqual(expect.arrayContaining(['eslint.config.ts.bak', 'packages/core/eslint.config.js.bak']));
  expect(backup).toBe('mine\n');

  expect(reported).toStrictEqual([
    'Wrote apps/web/package.json',
    'Wrote packages/core/package.json',
    'Wrote packages/core/eslint.config.ts',
    'Wrote package.json',
    'Wrote eslint.config.ts',
    'Install the lint dependencies:\n  npm install',
  ]);

  const again = depsOf();

  await syncRun(false, questions, again);

  const settled = noticesOf(again);

  expect(settled).toStrictEqual([UP_TO_DATE]);
});

it('writes nothing and passes where every step is declined', async () => {
  await fallBehind();

  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
  expect(deps.printer.stage).toHaveBeenCalledExactlyOnceWith('Plan');
});

it('writes the agent files and fails where nobody can answer the one step', async () => {
  await replaceIn('apps/web/package.json', LINT_CONFIG, '$1^1.0.0"');
  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');

  const before = await textsUnder();
  const syncing = syncRun(false, questions, depsOf({ isTerminal: false }));

  await expect(syncing).rejects.toThrow(
    'sync asks before it writes a step, so it skipped each one listed above. Run it in a terminal, or pass --yes.',
  );

  const after = await textsUnder();
  const changed = changedBetween(before, after);

  expect(changed).toStrictEqual(['plugins/linteljs/hooks/hooks.json']);
});

it('takes every step under --yes with no terminal', async () => {
  await fallBehind();

  const unasked = depsOf({ isTerminal: false });

  await syncRun(true, questions, unasked);

  const said = noticesOf(unasked);
  const moved = said
    .filter((notice) => {
      return notice.startsWith('Moved ');
    });

  expect(moved).toStrictEqual([
    'Moved packages/core/eslint.config.js to packages/core/eslint.config.js.bak',
    'Moved eslint.config.ts to eslint.config.ts.bak',
  ]);

  const deps = depsOf();

  await syncRun(false, questions, deps);

  const notices = noticesOf(deps);

  expect(notices).toStrictEqual([UP_TO_DATE]);
});

it('writes nothing at all where a step is cancelled', async () => {
  await fallBehind();
  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');

  const before = await textsUnder();
  const { prompter } = scriptedPrompter({}, STEPS[4]);
  const syncing = syncRun(false, questions, depsOf({ prompter }));

  await expect(syncing).rejects.toThrow('Cancelled: nothing was written.');

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
});

const TYPESCRIPT = /("typescript": ")[^"]+"/u;

const RESOLUTION = '"moduleResolution": "bundler"';

it('takes TypeScript 6 on a no, with what the config of each project needs, and says so once', async () => {
  await replaceIn('apps/web/package.json', TYPESCRIPT, '$1~5.9.3"');
  await replaceIn('apps/web/tsconfig.json', RESOLUTION, '"moduleResolution": "node"');
  await replaceIn('packages/core/package.json', / {4}"jiti": "[^"]+",\n/u, '');

  const deps = depsOf();

  await syncRun(false, questions, deps);

  const manifest = await textAt('apps/web/package.json');
  const config = await textAt('apps/web/tsconfig.json');
  const backup = await textAt('apps/web/tsconfig.json.bak');
  const core = await textAt('packages/core/package.json');
  const notices = noticesOf(deps);

  expect(manifest).toContain('"typescript": "~6.0.3"');
  expect(core).not.toContain('"jiti"');
  expect(config).toContain('"ignoreDeprecations": "6.0"');
  expect(backup).not.toContain('ignoreDeprecations');

  expect(notices).toStrictEqual([
    'apps/web: linteljs requires TypeScript 6, so this run moves it in package.json:\n  typescript  ~5.9.3 -> ~6.0.3',
    expect.stringContaining('packages/core: lint dependencies missing or behind:'),
    'Moved apps/web/tsconfig.json to apps/web/tsconfig.json.bak',
    'Wrote apps/web/package.json',
    'Wrote apps/web/tsconfig.json',
    'Install the lint dependencies:\n  npm install',
    expect.stringContaining('apps/web: tsconfig.json keeps your build settings, and gains '),
    expect.stringContaining('apps/web: tsconfig.json sets what TypeScript 7 drops'),
  ]);
});

it.each(['5.9.3', '^7'])('moves a pin on TypeScript %s, and says all is up to date after it', async (pin) => {
  await replaceIn('package.json', /^\{/u, `{\n  "overrides": { "typescript": "${pin}" },`);

  const deps = depsOf();

  await syncRun(false, questions, deps);

  const manifest = await textAt('package.json');
  const notices = noticesOf(deps);
  const again = depsOf();

  await syncRun(false, questions, again);

  const settled = noticesOf(again);

  expect(manifest).toMatch(/"overrides": \{\s+"typescript": "~6\.0\.3"/u);
  expect(notices).toContain('Install the lint dependencies:\n  npm install');
  expect(notices).toContainEqual(expect.stringContaining(`package.json overrides: ${pin} -> ~6.0.3`));
  expect(settled).toStrictEqual([UP_TO_DATE]);
});

it('moves a pin the pnpm settings hold on one line, and leaves the rest of it', async () => {
  await monoWith('pnpm/12.0.0');

  const held = await replaceIn('pnpm-workspace.yaml', /$/u, '\noverrides: { semver: ^7.0.0, typescript: "^5.9.3" }\n');
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const settings = await textAt('pnpm-workspace.yaml');
  const notices = noticesOf(deps);

  expect(settings).toBe(held.replace('^5.9.3', '~6.0.3'));
  expect(notices).toContainEqual(expect.stringContaining('pnpm-workspace.yaml overrides: ^5.9.3 -> ~6.0.3'));
});

it.each([
  'latest',
  '>=6',
  '^7',
])('takes TypeScript 6 for %s, which may install another', async (range) => {
  await replaceIn('packages/core/package.json', TYPESCRIPT, `$1${range}"`);

  const deps = depsOf();

  await syncRun(false, questions, deps);

  const manifest = await textAt('packages/core/package.json');

  expect(manifest).toContain('"typescript": "~6.0.3"');
  expect(deps.printer.notice).toHaveBeenCalledWith(expect.stringContaining(`typescript  ${range} -> ~6.0.3`));
});

it('moves TypeScript in both fields that hold it, and says so for each range', async () => {
  const path = 'apps/web/package.json';

  await replaceIn(path, TYPESCRIPT, '$1~5.8.0"');
  await replaceIn(path, '"dependencies": {', '"dependencies": {\n    "typescript": "~5.9.0",');

  const deps = depsOf();

  await syncRun(false, questions, deps);

  const manifest = await textAt(path);
  const ranges = manifest.match(/"typescript": "[^"]+"/gu);

  expect(ranges).toStrictEqual(['"typescript": "~6.0.3"', '"typescript": "~6.0.3"']);

  expect(deps.printer.notice).toHaveBeenCalledWith(
    expect.stringContaining('typescript  ~5.9.0 -> ~6.0.3\n  typescript  ~5.8.0 -> ~6.0.3'),
  );
});

it('stops before any write where TypeScript 6 needs a newer framework, naming each project', async () => {
  await main([
    'ng',
    '--no-install',
    '--project',
    'admin',
    '--target',
    'angular-cli',
    '--project',
    'store',
    '--target',
    'angular-cli',
  ], depsOf({ cwd: parent }));

  root = join(parent, 'ng');

  const manifests = ['apps/admin/package.json', 'apps/store/package.json'];

  for (const path of manifests) {
    await replaceIn(path, TYPESCRIPT, '$1~5.9.3"');
    await replaceIn(path, /("@angular\/[\w-]+": ")[^"]+"/gu, '$1^21.1.0"');
  }

  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');

  const before = await textsUnder();
  const syncing = syncRun(true, questions, depsOf());

  await expect(syncing).rejects.toThrow(
    /^apps\/admin: linteljs needs [^]+ and run sync again\.\napps\/store: linteljs needs [^]+ and run sync again\.$/u,
  );

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
});

it('refuses a project on another test runner before any write', async () => {
  await replaceIn('apps/web/package.json', '"vitest":', '"jest":');
  await rm(join(root, 'plugins/linteljs/hooks/hooks.json'));

  const before = await textsUnder();
  const syncing = syncRun(false, questions, depsOf());

  await expect(syncing).rejects.toThrow(
    'apps/web: nothing was written: this project runs its suites on jest, and linteljs now runs them on vitest. '
    + 'sync changes no runner,',
  );

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
});

it('names no directory in the refusal of a single repo', async () => {
  await main([
    'app',
    '--no-install',
    '--target',
    'vite-react',
  ], depsOf({ cwd: parent }));

  root = join(parent, 'app');

  await replaceIn('package.json', '"vitest":', '"jest":');

  const syncing = syncRun(false, questions, depsOf());

  await expect(syncing).rejects.toThrow(/^nothing was written: /u);
});

const monoWith = async (agent: string): Promise<void> => {
  vi.stubEnv('npm_config_user_agent', `${agent} node/v26.0.0 darwin arm64`);

  await main([
    'mono',
    '--no-install',
    '--project',
    'web',
    '--target',
    'next',
    '--project',
    'core',
    '--target',
    'typescript',
  ], depsOf({ cwd: parent }));

  root = join(parent, 'mono');
};

it.each([
  [
    'pnpm/12.0.0',
    'pnpm-workspace.yaml',
    /('@linteljs\/eslint-config': ')[^']+(')/u,
  ],
  [
    'bun/1.4.0',
    'package.json',
    /("@linteljs\/eslint-config": ")\^[^"]+(")/u,
  ],
])('offers the root catalog of a %s monorepo, under the root\'s own step', async (agent, file, entry) => {
  await monoWith(agent);

  const planned = await textAt(file);

  await replaceIn(file, entry, '$1^1.0.0$2');

  const question = `Update them in ${file}?`;
  const { prompter, messages } = scriptedPrompter({ [question]: ['yes'] });
  const deps = depsOf({ prompter });

  await syncRun(false, questions, deps);

  const synced = await textAt(file);
  const notices = noticesOf(deps);

  expect(messages).toStrictEqual([question]);
  expect(synced).toBe(planned);

  expect(notices).toStrictEqual([
    '@linteljs/* versions behind:\n  @linteljs/eslint-config  ^1.0.0 -> ^2.0.0',
    `Wrote ${file}`,
  ]);
});

it.each([
  [
    'a named catalog of pnpm',
    'pnpm/12.0.0',
    'pnpm-workspace.yaml',
    "\ncatalogs:\n  old: # until the port\n    typescript: '~5.9.3'   # held\n    react: ^18.3.1\n",
  ],
  [
    'a catalog of pnpm on one line',
    'pnpm/12.0.0',
    'pnpm-workspace.yaml',
    '\ncatalogs: { old: { "react": ^18.3.1, typescript: ~5.9.3 } }\n',
  ],
  [
    'a catalog of pnpm with an alias',
    'pnpm/12.0.0',
    'pnpm-workspace.yaml',
    '\ncatalogs:\n  mine: &mine\n    typescript: ~5.9.3\n  old: *mine\n',
  ],
  [
    'a catalog of Yarn',
    'yarn/4.10.0',
    '.yarnrc.yml',
    '\ncatalogs:\n  old:\n    typescript: "~5.9.3"\n',
  ],
  [
    'a catalog of Bun at the top level',
    'bun/1.4.0',
    'package.json',
    ',\n  "catalogs": { "old": { "typescript": "~5.9.3" } }\n}\n',
  ],
])('moves TypeScript in %s, where it stands', async (_, agent, file, catalogs) => {
  await monoWith(agent);

  const held = await replaceIn(file, file === 'package.json' ? /\n\}\n$/u : /$/u, catalogs);
  const manifest = await replaceIn('apps/web/package.json', TYPESCRIPT, '$1catalog:old"');
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const synced = await textAt(file);
  const kept = await textAt('apps/web/package.json');
  const notices = noticesOf(deps);
  const again = depsOf();

  await syncRun(false, questions, again);

  const settled = noticesOf(again);

  expect(synced).toBe(held.replace('~5.9.3', '~6.0.3'));
  expect(kept).toBe(manifest);

  expect(notices).toContain(
    `linteljs requires TypeScript 6, so this run moves it in ${file}:\n  typescript  ~5.9.3 -> ~6.0.3`,
  );

  expect(settled).toStrictEqual([UP_TO_DATE]);
});

it('writes nothing where the pnpm settings are not YAML, and names the file', async () => {
  await monoWith('pnpm/12.0.0');
  await writeFile(join(root, 'pnpm-workspace.yaml'), 'catalog:\n  typescript: ~5.9.3\n eslint: ^9.0.0\n');

  const before = await textsUnder();
  const syncing = syncRun(true, questions, depsOf());

  await expect(syncing).rejects.toThrow('pnpm-workspace.yaml is not valid YAML: ');

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
});

it('names the lines an Expo project lacks for a language recorded later, and leaves its app config', async () => {
  await main([
    'phone',
    '--no-install',
    '--target',
    'expo',
    '--languages',
    'ja',
  ], depsOf({ cwd: parent }));

  root = join(parent, 'phone');

  await replaceIn('linteljs.config.json', '"ja"', '"ja", "ar"');

  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const notices = noticesOf(deps);

  expect(after).toStrictEqual(before);
  expect(notices).toHaveLength(1);
  expect(notices[0]).toMatch(/^app\.config\.ts is yours .+ supportsRTL: true,\n.+'ar',/su);

  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');

  const writing = depsOf();

  await syncRun(false, questions, writing);

  const written = noticesOf(writing);

  expect(written).toStrictEqual(['Wrote plugins/linteljs/hooks/hooks.json', ...notices]);
});
