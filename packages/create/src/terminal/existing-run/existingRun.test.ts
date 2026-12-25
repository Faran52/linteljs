import {
  mkdir,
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
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { parsedAs } from '@utils/objectUtils';

import { isShare, stringRecordOf } from '@assemble/utils/shareUtils';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { filesUnder } from '@disk';
import { packageManagerSpawn, runSpawn } from '@spawns';

import { main } from '../main/main';
import { type MainDeps } from '../types';

import { type Existing, existingRun } from './existingRun';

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

const SETUP_NOTICE = 'vitest.config.ts runs __mocks__/setupTests.ts';

const YES: Existing = {
  answers: { target: 'vite-react' },
  yes: true,
  install: false,
};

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

const textOf = async (path: string): Promise<string> => {
  return await readFile(join(root, path), 'utf8');
};

const textsUnder = async (): Promise<Record<string, string>> => {
  const files = await filesUnder(root);
  const reads = files
    .map(async (file) => {
      const text = await textOf(file);
      const entry: [string, string] = [file, text];

      return entry;
    });
  const entries = await Promise.all(reads);

  return Object.fromEntries(entries);
};

const noticesOf = ({ printer }: MainDeps): string[] => {
  return vi.mocked(printer.notice)
    .mock.calls
    .map(([message]) => {
      return message;
    });
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-existing-');

  parent = await mkdtemp(prefix);
  root = join(parent, 'checkout');
  await mkdir(root);
  vi.stubEnv('npm_config_user_agent', 'pnpm/12.5.1 npm/? node/? darwin arm64');
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();

  await rm(parent, {
    recursive: true,
    force: true,
  });
});

describe('a project with no config of ours', () => {
  beforeEach(async () => {
    await mkdir(join(root, 'src'));
    await writeFile(join(root, 'src', 'main.tsx'), 'mine\n');
    await writeFile(join(root, 'vite.config.ts'), 'mine\n');
    await writeFile(join(root, 'eslint.config.js'), 'mine\n');
    await writeFile(join(root, 'package.json'), '{ "name": "@acme/shop", "scripts": { "deploy": "./deploy.sh" } }\n');
  });

  it('takes the standard and keeps its source, build config, name and scripts', async () => {
    await existingRun(YES, questions, depsOf());

    const texts = await textsUnder();
    const source = Object.keys(texts)
      .filter((path) => {
        return /^(?:src|public|__mocks__)\//u.test(path);
      });

    expect(source).toStrictEqual(['src/main.tsx']);

    expect(texts['src/main.tsx']).toBe('mine\n');
    expect(texts['vite.config.ts']).toBe('mine\n');
    expect(texts['eslint.config.js.bak']).toBe('mine\n');
    expect(texts['eslint.config.js']).toBeUndefined();
    expect(texts['eslint.config.ts']).toContain('linteljs(');
    expect(texts['linteljs.config.json']).toContain('"layout": "single"');
    expect(texts['package.json']).toMatch(/"name": "@acme\/shop"[^]*"deploy": "\.\/deploy\.sh"[^]*"lint:fix"/u);
    expect(texts['README.md']).toContain('# shop\n');
  });

  it('says what to do where pnpm refuses the lockfile, and only when it adds the rule', async () => {
    await writeFile(join(root, 'pnpm-lock.yaml'), "lockfileVersion: '9.0'\n");

    const first = depsOf();
    const second = depsOf();

    await existingRun(YES, questions, first);
    await existingRun(YES, questions, second);

    const said = noticesOf(first);
    const again = noticesOf(second);

    expect(said).toContainEqual(expect.stringContaining('run `pnpm purge --lockfile`'));
    expect(again).not.toContainEqual(expect.stringContaining('run `pnpm purge --lockfile`'));
  });

  it('names a 1.x lintel.config.json and leaves it', async () => {
    await writeFile(join(root, 'lintel.config.json'), '{ "target": "react" }\n');

    const deps = depsOf();

    await existingRun(YES, questions, deps);

    const notices = noticesOf(deps);
    const legacy = await textOf('lintel.config.json');

    expect(notices).toContainEqual(expect.stringContaining('lintel.config.json is from 1.x and no longer read'));
    expect(legacy).toBe('{ "target": "react" }\n');
  });

  it('takes Husky 9 under --yes, in place of a husky install, and names the hook that loads husky.sh', async () => {
    await mkdir(join(root, '.husky'));
    await writeFile(join(root, '.husky', 'pre-push'), '. "$(dirname -- "$0")/_/husky.sh"\nnpm test\n');

    await writeFile(join(root, 'package.json'), JSON.stringify({
      scripts: { prepare: 'husky install' },
      devDependencies: { husky: '^8.0.3' },
    }));

    const deps = depsOf();

    await existingRun(YES, questions, deps);

    const manifest = await textOf('package.json');
    const notices = noticesOf(deps);

    expect(manifest).toMatch(/"prepare": "husky",[^]*"husky": "\^9\./u);
    expect(notices).toContainEqual(expect.stringContaining('prepare: husky install -> husky'));
    expect(notices).toContainEqual(expect.stringMatching(/husky\.sh, .+ take it out of \.husky\/pre-push\.$/u));
  });

  it.each([true, false])('removes and names the old lint config and what extends it, under yes=%s', async (yes) => {
    await writeFile(join(root, '.eslintrc.json'), '{ "extends": "next/core-web-vitals" }\n');

    await writeFile(join(root, 'package.json'), JSON.stringify({
      dependencies: { 'eslint-config-next': '^15.5.0' },
      devDependencies: { eslint: '^9.39.0' },
    }));

    const deps = depsOf();

    await existingRun({
      ...YES,
      yes,
    }, questions, deps);

    const manifest = await textOf('package.json');
    const notices = noticesOf(deps);

    expect(manifest).not.toContain('eslint-config-next');
    expect(notices).toContainEqual(expect.stringContaining('eslint-config-next: ^15.5.0 -> removed'));
    expect(notices).toContainEqual(expect.stringContaining('takes the place of .eslintrc.json'));
  });

  it('keeps the lint library a rule of its own imports, and names a plugin npm refuses', async () => {
    await mkdir(join(root, 'rules'));
    await writeFile(join(root, 'rules', 'no-foo.ts'), "import { ESLintUtils } from '@typescript-eslint/utils';\n");

    await writeFile(join(root, 'package.json'), JSON.stringify({
      devDependencies: {
        '@typescript-eslint/parser': '^7.18.0',
        '@typescript-eslint/utils': '^8.60.0',
        'eslint-plugin-promise': '^6.6.0',
      },
    }));

    const deps = depsOf();

    await existingRun(YES, questions, deps);

    const manifest = await textOf('package.json');
    const notices = noticesOf(deps);

    expect(manifest).toContain('"@typescript-eslint/utils": "^8.60.0"');
    expect(notices).toContainEqual(expect.stringContaining('@typescript-eslint/parser: ^7.18.0 -> removed'));
    expect(notices).toContainEqual(expect.stringContaining('eslint-plugin-promise: ^6.6.0 (eslint 10 needs 7.3 or'));
  });

  it('names the setup file the new Vitest config runs, and only where it is missing', async () => {
    const without = depsOf();
    const again = depsOf();

    await existingRun(YES, questions, without);
    await existingRun(YES, questions, again);

    const first = noticesOf(without)
      .filter((notice) => {
        return notice.startsWith(SETUP_NOTICE);
      });
    const second = noticesOf(again)
      .filter((notice) => {
        return notice.startsWith(SETUP_NOTICE);
      });

    expect(first).toHaveLength(1);
    expect(second).toStrictEqual([]);
  });

  it('asks the framework first and never the layout', async () => {
    const { prompter, messages } = scriptedPrompter({ Framework: ['typescript'] });

    await existingRun({
      ...YES,
      answers: {},
      yes: false,
    }, questions, depsOf({ prompter }));

    const recorded = await textOf('linteljs.config.json');

    expect(messages[0]).toBe('Framework');
    expect(messages).not.toContain('Repository layout');

    expect(messages).toContain('Replace eslint.config.js with eslint.config.ts? The current file is kept as '
      + 'eslint.config.js.bak.');

    expect(recorded).toContain('"target": "typescript"');
  });

  it('refuses a version-one config, and answers again once its message is followed', async () => {
    const configPath = join(root, 'linteljs.config.json');

    await writeFile(configPath, '{ "schemaVersion": 1 }\n');

    const before = await textsUnder();
    const refused = existingRun(YES, questions, depsOf());

    await expect(refused).rejects.toThrow('delete it, then run create --existing and answer again');

    const after = await textsUnder();

    expect(after).toStrictEqual(before);

    await rm(configPath);
    await existingRun(YES, questions, depsOf());

    const recorded = await textOf('linteljs.config.json');

    expect(recorded).toContain('"schemaVersion": 2');
  });

  it('refuses --yes with no framework named, writing nothing', async () => {
    const before = await textsUnder();
    const running = existingRun({
      ...YES,
      answers: { styling: 'tailwind' },
    }, questions, depsOf());

    await expect(running).rejects.toThrow('--existing never guesses a framework: name yours with --target.');

    const after = await textsUnder();

    expect(after).toStrictEqual(before);
  });

  it('refuses a test runner the framework no longer runs on, writing nothing', async () => {
    await writeFile(join(root, 'package.json'), '{ "devDependencies": { "jest": "^30.0.0" } }\n');

    const before = await textsUnder();
    const running = existingRun(YES, questions, depsOf());

    await expect(running).rejects.toThrow('create --existing changes no runner');

    const after = await textsUnder();

    expect(after).toStrictEqual(before);
  });

  it('throws the host refusal', async () => {
    vi.stubEnv('npm_config_user_agent', '');
    vi.mocked(packageManagerSpawn).mockReturnValueOnce(undefined);

    const running = existingRun(YES, questions, depsOf());

    await expect(running).rejects.toThrow('npm');
  });

  it('names what stands between lint and the TypeScript no tsconfig.json takes in', async () => {
    const deps = depsOf();

    await mkdir(join(root, 'tests'));
    await writeFile(join(root, 'tests', 'a.ts'), 'mine\n');
    await writeFile(join(root, 'tsconfig.json'), '{ "include": ["src"] }\n');
    await existingRun(YES, questions, deps);

    const notices = noticesOf(deps);

    expect(notices).toContainEqual(expect.stringContaining('TypeScript could not list'));
  });
});

describe('a tsconfig.json of its own', () => {
  const QUESTION = 'Replace tsconfig.json? The current file is kept as tsconfig.json.bak.';

  const LIBRARY = '{ "compilerOptions": { "outDir": "dist" }, "include": ["src"] }\n';

  const saidIn = (deps: MainDeps): boolean => {
    return noticesOf(deps)
      .some((notice) => {
        return notice.startsWith('tsconfig.json keeps your build settings');
      });
  };

  beforeEach(async () => {
    await writeFile(join(root, 'tsconfig.json'), LIBRARY);
  });

  it('keeps what decides the build, says what it gains, and is left alone by a second run', async () => {
    const first = depsOf();
    const second = depsOf();

    await existingRun(YES, questions, first);

    const before = await textsUnder();

    await existingRun(YES, questions, second);

    const after = await textsUnder();
    const isSaid = saidIn(first);
    const isSaidAgain = saidIn(second);

    expect(before['tsconfig.json']).toMatch(/"outDir": "dist"[^]*"strict": true/u);
    expect(before['tsconfig.json']).not.toContain('noEmit');
    expect(before['tsconfig.json.bak']).toBe(LIBRARY);
    expect(isSaid).toBe(true);
    expect(after).toStrictEqual(before);
    expect(isSaidAgain).toBe(false);
  });

  it('has a build of what it references name those, and says so once', async () => {
    const first = depsOf();
    const second = depsOf();

    await writeFile(join(root, 'package.json'), '{ "scripts": { "build": "tsc -b && vite build" } }\n');
    await writeFile(join(root, 'tsconfig.app.json'), LIBRARY);

    await writeFile(
      join(root, 'tsconfig.json'),
      '{ "files": [], "references": [{ "path": "./tsconfig.app.json" }] }\n',
    );

    await existingRun(YES, questions, first);

    const before = await textsUnder();

    await existingRun(YES, questions, second);

    const after = await textsUnder();
    const said = 'build: tsc -b && vite build -> tsc -b tsconfig.app.json && vite build';
    const notices = noticesOf(first);
    const again = noticesOf(second);

    expect(before['package.json']).toContain('"build": "tsc -b tsconfig.app.json && vite build"');
    expect(before['package.json']).toContain('"typecheck": "tsc -b --noEmit"');
    expect(notices).toContainEqual(expect.stringContaining(said));
    expect(after).toStrictEqual(before);
    expect(again).not.toContainEqual(expect.stringContaining('build:'));
  });

  it.each([['yes', true], ['no', false]])('says so where the question is answered %s', async (answer, isSaid) => {
    const { prompter } = scriptedPrompter({ [QUESTION]: [answer] });
    const deps = depsOf({ prompter });

    await existingRun({
      ...YES,
      yes: false,
    }, questions, deps);

    const isFound = saidIn(deps);

    expect(isFound).toBe(isSaid);
  });
});

describe('a package a major behind', () => {
  const versionsOf = async (): Promise<(string | undefined)[]> => {
    const text = await textOf('package.json');
    const manifest = parsedAs(text, isShare) ?? {};
    const packages = stringRecordOf(manifest, 'devDependencies');
    const versions = [
      packages['eslint'],
      packages['vitest'],
      packages['@vitest/coverage-v8'],
    ];

    return versions;
  };

  const askedIn = (messages: readonly string[]): string => {
    const asked = messages
      .filter((message) => {
        return message.startsWith('Move these packages');
      });

    return asked.join('');
  };

  beforeEach(async () => {
    await writeFile(join(root, 'package.json'), '{ "devDependencies": { "eslint": "^9.39.0", "vitest": "^4.0.0" } }\n');
  });

  it('moves under --yes where the setup cannot do without, and the run names what stays, again too', async () => {
    const { prompter, messages } = scriptedPrompter();
    const deps = depsOf({ prompter });

    await existingRun(YES, questions, deps);

    const kept = await versionsOf();
    const again = depsOf();

    await existingRun(YES, questions, again);

    const notices = noticesOf(deps);
    const repeated = noticesOf(again);

    expect(messages).toStrictEqual([]);

    const [eslint, ...others] = kept;

    expect(eslint).toMatch(/^\^10\./u);
    expect(others).toStrictEqual(['^4.0.0', '^4.0.0']);
    expect(notices).toContainEqual(expect.stringMatching(/cannot do without:[^]*eslint: \^9\.39\.0 -> \^10\./u));
    expect(notices).toContainEqual(expect.stringMatching(/coverage-v8: .+ \(added to match your vitest; used by/u));
    expect(repeated).not.toContainEqual(expect.stringContaining('added to match'));

    expect(notices).toContainEqual(expect.stringContaining('vitest: ^4.0.0, where linteljs sets up ^5.'));
    expect(notices).not.toContainEqual(expect.stringContaining('eslint: ^9.39.0, where'));
    expect(notices).not.toContainEqual(expect.stringContaining('packages changed'));
    expect(repeated).not.toContainEqual(expect.stringContaining('which it cannot do without'));
    expect(repeated).toContainEqual(expect.stringContaining('vitest: ^4.0.0, where linteljs sets up ^5.'));
  });

  it('stops --yes before any write where the setup needs a newer framework', async () => {
    const manifest = '{ "dependencies": { "react": "^18.3.1", "react-dom": "^18.3.1" } }\n';

    await writeFile(join(root, 'package.json'), manifest);

    const run = existingRun({
      ...YES,
      answers: {
        target: 'vite-react',
        router: 'react-router',
      },
    }, questions, depsOf());

    await expect(run).rejects.toThrow('react: ^18.3.1 -> ^19.');

    await expect(run).rejects.toThrow(
      '\n  Upgrade it first with its own upgrade guide and run this again, or run create --existing without --yes in a '
      + 'terminal and answer Yes, which changes the version numbers and not your code.',
    );

    const texts = await textsUnder();

    expect(texts).toStrictEqual({ 'package.json': manifest });
  });

  it('is asked about once, and moves on a yes', async () => {
    const first = scriptedPrompter();

    await existingRun({
      ...YES,
      yes: false,
    }, questions, depsOf({ prompter: first.prompter }));

    const refused = await versionsOf();
    const question = askedIn(first.messages);
    const second = scriptedPrompter({ [question]: ['yes'] });
    const deps = depsOf({ prompter: second.prompter });

    await existingRun({
      ...YES,
      yes: false,
    }, questions, deps);

    const moved = await versionsOf();
    const notices = noticesOf(deps);

    expect(refused).toStrictEqual([
      '^9.39.0',
      '^4.0.0',
      '^4.0.0',
    ]);

    expect(question).toContain('eslint: ^9.39.0 -> ^10.');

    const versions = moved.join(' ');
    const third = scriptedPrompter();

    await existingRun({
      ...YES,
      yes: false,
    }, questions, depsOf({ prompter: third.prompter }));

    const asked = askedIn(third.messages);

    expect(versions).toMatch(/^\^10\.\S+ (?<vitest>\^5\.\S+) \k<vitest>$/u);
    expect(asked).toBe('');

    expect(notices).toStrictEqual([
      expect.stringContaining('--target not used'),
      expect.stringContaining('package.json packages changed:'),
      expect.stringContaining('lint:types, lint:css and the coverage look in src/'),
      expect.stringContaining('git unavailable'),
    ]);
  });
});

describe('a project on TypeScript 5', () => {
  const CONFIG = '{ "compilerOptions": { "outDir": "dist", "baseUrl": "." }, "include": ["src"] }\n';

  const REPLACED = 'Replace tsconfig.json? The current file is kept as tsconfig.json.bak.';

  beforeEach(async () => {
    await mkdir(join(root, 'src'));
    await writeFile(join(root, 'src', 'index.ts'), 'mine\n');
    await writeFile(join(root, 'package.json'), '{ "devDependencies": { "typescript": "~5.9.3" } }\n');
    await writeFile(join(root, 'tsconfig.json'), CONFIG);
  });

  it('keeps the defaults it built with under --yes, says so, and is left alone by a second run', async () => {
    const deps = depsOf();
    const again = depsOf();

    await existingRun(YES, questions, deps);

    const before = await textsUnder();

    await existingRun(YES, questions, again);

    const after = await textsUnder();
    const notices = noticesOf(deps);
    const repeated = noticesOf(again);

    expect(before['tsconfig.json']).toContain('"rootDir": "./src"');
    expect(before['tsconfig.json']).toContain('"ignoreDeprecations": "6.0"');
    expect(notices).toContainEqual(expect.stringContaining('TypeScript 5 took these by itself and 6 does not'));
    expect(notices).toContainEqual(expect.stringContaining('baseUrl: remove it'));
    expect(after).toStrictEqual(before);
    expect(repeated).not.toContainEqual(expect.stringContaining('TypeScript 5 took'));
  });

  it('says once that nothing tells which TypeScript its config was for', async () => {
    await writeFile(join(root, 'package.json'), `${JSON.stringify({ devDependencies: { typescript: 'latest' } })}\n`);

    const deps = depsOf();
    const again = depsOf();

    await existingRun(YES, questions, deps);
    await existingRun(YES, questions, again);

    const notices = noticesOf(deps);
    const repeated = noticesOf(again);

    expect(notices).toContainEqual(expect.stringContaining('may matter to tsconfig.json, which this run could not'));
    expect(repeated).not.toContainEqual(expect.stringContaining('Nothing says which TypeScript'));
  });

  it('takes TypeScript 6 and them with no question where nothing else crosses a major', async () => {
    const { prompter, messages } = scriptedPrompter({ [REPLACED]: ['yes'] });
    const deps = depsOf({ prompter });

    await existingRun({
      ...YES,
      yes: false,
    }, questions, deps);

    const manifest = await textOf('package.json');
    const config = await textOf('tsconfig.json');
    const notices = noticesOf(deps);

    expect(messages).not.toContainEqual(expect.stringContaining('Move these packages'));
    expect(manifest).toContain('"typescript": "~6.0.');
    expect(config).toContain('"rootDir": "./src"');
    expect(notices).toContainEqual(expect.stringContaining('typescript: ~5.9.3 -> ~6.0.'));
  });

  it('takes TypeScript 6 on a no, and keeps the rest', async () => {
    await writeFile(join(root, 'package.json'), `${JSON.stringify({
      devDependencies: {
        eslint: '^9.39.0',
        typescript: '~5.9.3',
      },
    })}\n`);

    const { prompter, messages } = scriptedPrompter();
    const deps = depsOf({ prompter });

    await existingRun({
      ...YES,
      yes: false,
    }, questions, deps);

    const manifest = await textOf('package.json');
    const kept = noticesOf(deps)
      .find((notice) => {
        return notice.startsWith('package.json keeps your version');
      });

    const asked = /No keeps yours\.\n {4}eslint: [^]*whichever you answer:\n {4}typescript: ~5\.9\.3 -> ~6\./u;

    expect(messages).toContainEqual(expect.stringMatching(asked));

    expect(manifest).toContain('"typescript": "~6.0.');
    expect(manifest).toContain('"eslint": "^9.39.0"');
    expect(kept).toContain('eslint: ^9.39.0');
    expect(kept).not.toContain('typescript');
  });

  it('names it with the rest of what a yes moves', async () => {
    const manifest = `${JSON.stringify({
      devDependencies: {
        eslint: '^9.39.0',
        typescript: '~5.9.3',
      },
    })}\n`;
    const asking: Existing = {
      ...YES,
      yes: false,
    };
    const first = scriptedPrompter();

    await writeFile(join(root, 'package.json'), manifest);
    await existingRun(asking, questions, depsOf({ prompter: first.prompter }));
    await writeFile(join(root, 'package.json'), manifest);

    const question = first.messages
      .find((message) => {
        return message.startsWith('Move these packages');
      }) ?? '';
    const second = scriptedPrompter({ [question]: ['yes'] });
    const deps = depsOf({ prompter: second.prompter });

    await existingRun(asking, questions, deps);

    const notices = noticesOf(deps);

    expect(notices).toContainEqual(
      expect.stringMatching(/packages changed:\n {4}eslint: \^9\.\S+ -> \^10\.\S+\n {4}typescript: ~5\.\S+ -> ~6\./u),
    );
  });

  it('writes nothing on a no where TypeScript 6 needs a newer framework', async () => {
    await writeFile(join(root, 'package.json'), `${JSON.stringify({
      dependencies: { '@angular/core': '^21.1.0' },
      devDependencies: {
        '@angular/build': '^21.1.0',
        '@angular/compiler-cli': '^21.1.0',
        'typescript': '~5.9.3',
      },
    })}\n`);

    const before = await textsUnder();
    const { prompter, messages } = scriptedPrompter();
    const run = existingRun({
      ...YES,
      answers: { target: 'angular-cli' },
      yes: false,
    }, questions, depsOf({ prompter }));

    await expect(run).rejects.toThrow('@angular/core: ^21.1.0 -> ^22.');

    const after = await textsUnder();

    expect(messages).toContainEqual(expect.stringContaining('so No stops the run and writes nothing.'));
    expect(after).toStrictEqual(before);
  });

  it.each([
    'latest',
    '*',
    'next',
    '<6',
    'npm:typescript@5.9.3',
    'catalog:legacy',
    '>=6.0.5',
    '^6 || ^7',
  ])('takes TypeScript 6 for %s, and leaves an alias under another name', async (range) => {
    await mkdir(join(root, 'node_modules/typescript'), { recursive: true });
    await writeFile(join(root, 'node_modules/typescript/package.json'), '{ "version": "5.9.3" }');

    await writeFile(join(root, 'package.json'), `${JSON.stringify({
      devDependencies: {
        '@typescript/native': 'npm:typescript@7.1.2',
        'typescript': range,
      },
    })}\n`);

    const deps = depsOf();

    await existingRun(YES, questions, deps);

    const manifest = await textOf('package.json');
    const config = await textOf('tsconfig.json');
    const notices = noticesOf(deps);

    expect(manifest).toContain('"typescript": "~6.0.3"');
    expect(manifest).toContain('"@typescript/native": "npm:typescript@7.1.2"');
    expect(config).toContain('"ignoreDeprecations": "6.0"');
    expect(notices).toContainEqual(expect.stringContaining(`typescript: ${range} -> ~6.0.3`));
  });

  it.each(['yes', 'no'])('moves a pin that would keep TypeScript 5 on a %s', async (answer) => {
    await writeFile(join(root, 'package.json'), `${JSON.stringify({
      overrides: { typescript: '5.9.3' },
      devDependencies: { typescript: '~6.0.3' },
    })}\n`);

    const { prompter } = scriptedPrompter({ [REPLACED]: ['yes'] });
    const deps = depsOf({ prompter });

    await existingRun({
      ...YES,
      yes: answer === 'yes',
    }, questions, deps);

    const manifest = await textOf('package.json');
    const config = await textOf('tsconfig.json');
    const notices = noticesOf(deps);

    expect(manifest).not.toContain('5.9.3');
    expect(config).toContain('"ignoreDeprecations": "6.0"');
    expect(notices).toContainEqual(expect.stringContaining('package.json overrides: 5.9.3 -> ~6.0.3'));
    expect(notices).not.toContainEqual(expect.stringContaining('fields changed'));
  });

  it.each([
    ['overrides:\n  typescript: 5.9.3\n', 'overrides:\n  typescript: ~6.0.3\n'],
    ['overrides: { typescript: ^5.9.3 }\n', 'overrides: { typescript: ~6.0.3 }\n'],
    ['overrides: {}\n', 'overrides: {}\n'],
  ])('moves a pin in the pnpm settings, whichever manager runs create: %j', async (held, moved) => {
    vi.stubEnv('npm_config_user_agent', 'npm/12.0.0 node/v26.0.0 darwin arm64');
    await writeFile(join(root, 'package.json'), `${JSON.stringify({ devDependencies: { typescript: '~5.9.3' } })}\n`);
    await writeFile(join(root, 'pnpm-workspace.yaml'), held);
    await existingRun(YES, questions, depsOf());

    const settings = await textOf('pnpm-workspace.yaml');

    expect(settings).toBe(moved);
  });

  it.each([
    [
      'Yarn',
      'yarn@4.10.0',
      '.yarnrc.yml',
      'catalog:',
      'catalog:\n  typescript: ~5.9.3\n',
    ],
    [
      'pnpm',
      'pnpm@12.0.0',
      'pnpm-workspace.yaml',
      'catalog:',
      'catalog:\n  typescript: ~5.9.3\n',
    ],
    [
      'pnpm, a named one',
      'pnpm@12.0.0',
      'pnpm-workspace.yaml',
      'catalog:old',
      'catalogs:\n  old:\n    typescript: ~5.9.3\n',
    ],
    [
      'pnpm, on one line',
      'pnpm@12.0.0',
      'pnpm-workspace.yaml',
      'catalog:',
      'catalog: { "typescript": ~5.9.3 }\n',
    ],
    [
      'pnpm, by an alias',
      'pnpm@12.0.0',
      'pnpm-workspace.yaml',
      'catalog:',
      'ts: &ts ~5.9.3\ncatalog:\n  typescript: *ts\n',
    ],
  ])('takes TypeScript 6 where a catalog holds 5: %s', async (_, packageManager, file, range, text) => {
    await writeFile(join(root, 'package.json'), `${JSON.stringify({
      packageManager,
      devDependencies: { typescript: range },
    })}\n`);

    await writeFile(join(root, file), text);
    await existingRun(YES, questions, depsOf());

    const manifest = await textOf('package.json');
    const config = await textOf('tsconfig.json');

    expect(manifest).toContain('"typescript": "~6.0.3"');
    expect(config).toContain('"ignoreDeprecations": "6.0"');
  });

  it('leaves a range its named catalog holds on 6', async () => {
    await writeFile(join(root, 'package.json'), `${JSON.stringify({
      packageManager: 'pnpm@12.0.0',
      devDependencies: {
        eslint: '^9.39.0',
        typescript: 'catalog:new',
      },
    })}\n`);

    await writeFile(join(root, 'pnpm-workspace.yaml'), 'catalogs:\n  new:\n    typescript: ~6.0.2\n');
    await existingRun(YES, questions, depsOf());

    const manifest = await textOf('package.json');
    const settings = await textOf('pnpm-workspace.yaml');

    expect(manifest).toContain('"typescript": "catalog:new"');
    expect(manifest).toContain('"eslint": "^10.');
    expect(settings).toContain('typescript: ~6.0.2');
  });
});

it('points the gates at the source of a project with no src/, and says which finds nothing', async () => {
  await mkdir(join(root, 'app'));
  await writeFile(join(root, 'app', 'page.tsx'), 'mine\n');
  await writeFile(join(root, 'proxy.ts'), 'mine\n');

  const deps = depsOf();

  await existingRun({
    ...YES,
    answers: { target: 'next' },
  }, questions, deps);

  const manifest = await textOf('package.json');
  const runner = await textOf('vitest.config.ts');
  const notices = noticesOf(deps);

  expect(manifest).toContain('checkBannedPatterns.ts app proxy.ts"');
  expect(runner).toContain("include: ['app/**/*.{ts,tsx,mts,js,jsx,mjs}', 'proxy.ts']");
  expect(runner).toContain("'app/layout.tsx'");
  expect(notices).toContainEqual(expect.stringContaining('lint:css checks nothing yet'));
});

describe('the package of an answer', () => {
  const PACKAGES = [
    '@playwright/test',
    '@stylexjs/stylex',
    '@tanstack/react-query',
    '@testing-library/react',
    'es-toolkit',
    'msw',
    'react-hook-form',
    'react-router',
    'zod',
    'zustand',
  ];

  const installedOf = async (): Promise<string[]> => {
    const manifest = await textOf('package.json');

    return PACKAGES
      .filter((name) => {
        return manifest.includes(`"${name}": "`);
      });
  };

  it('goes in for each one a flag names, and for no default', async () => {
    const deps = depsOf();

    await existingRun({
      ...YES,
      answers: {
        target: 'vite-react',
        libraries: ['zod'],
        data: 'tanstack-query',
        form: 'react-hook-form',
        store: 'zustand',
        styling: 'stylex',
        router: 'react-router',
        testing: 'vitest',
        e2e: 'playwright',
      },
    }, questions, deps);

    const installed = await installedOf();
    const notices = noticesOf(deps);

    expect(installed).toStrictEqual([
      '@playwright/test',
      '@stylexjs/stylex',
      '@tanstack/react-query',
      '@testing-library/react',
      'react-hook-form',
      'react-router',
      'zod',
      'zustand',
    ]);

    expect(notices).toContainEqual(expect.stringContaining('playwright.config.ts runs the specs in e2e/'));
  });

  it('stays out where the run took the default unasked', async () => {
    await existingRun(YES, questions, depsOf());

    const installed = await installedOf();

    expect(installed).toStrictEqual([]);
  });

  it('goes in for a default confirmed in the prompt', async () => {
    await existingRun({
      ...YES,
      yes: false,
    }, questions, depsOf());

    const installed = await installedOf();

    expect(installed).toContain('es-toolkit');
  });
});

it.each([
  ['no package.json', undefined],
  ['a package.json with no name', '{ "private": true }\n'],
  ['a name npm refuses', '{ "name": "Not A Name" }\n'],
])('takes the directory\'s name for %s', async (_, manifest) => {
  if (manifest !== undefined) {
    await writeFile(join(root, 'package.json'), manifest);
  }

  await existingRun(YES, questions, depsOf());

  const readme = await textOf('README.md');

  expect(readme).toContain('# checkout\n');
});

it.each([
  ['package.json', '{ "workspaces": ["packages/*"] }\n'],
  ['pnpm-workspace.yaml', 'minimumReleaseAge: 2880\npackages:\n  - packages/*\n'],
])('refuses a monorepo of its own by its %s, writing nothing', async (path, text) => {
  await writeFile(join(root, path), text);

  const running = existingRun(YES, questions, depsOf());

  await expect(running).rejects.toThrow(
    '--existing runs in a single repo, and the package.json or pnpm-workspace.yaml here lists workspace packages: '
    + 'run it in one that stands alone.',
  );

  const texts = await textsUnder();

  expect(texts).toStrictEqual({ [path]: text });
});

it('takes a pnpm-workspace.yaml that holds settings alone', async () => {
  await writeFile(join(root, 'pnpm-workspace.yaml'), '# No packages: one repo.\nminimumReleaseAge: 2880\n');
  await existingRun(YES, questions, depsOf());

  const texts = await textsUnder();

  expect(texts).toHaveProperty(['linteljs.config.json']);
});

it('writes no build config beside one in another spelling, and says what of package.json it changed', async () => {
  await writeFile(join(root, 'vite.config.js'), 'mine\n');
  await writeFile(join(root, 'package.json'), '{ "scripts": { "lint": "oxlint" } }\n');

  const deps = depsOf();

  await existingRun(YES, questions, deps);

  const texts = await textsUnder();

  expect(texts).not.toHaveProperty(['vite.config.ts']);
  expect(deps.printer.notice).toHaveBeenCalledWith(expect.stringContaining('lint: oxlint -> eslint .'));
});

describe('a workspace linteljs wrote', () => {
  const createIn = async (...argv: string[]): Promise<void> => {
    await main([
      'shop',
      '--no-install',
      ...argv,
    ], depsOf({ cwd: parent }));

    root = join(parent, 'shop');
  };

  it('changes nothing in a project it has just created, on its recorded answers', async () => {
    await createIn('--target', 'next', '--styling', 'tailwind');

    const before = await textsUnder();

    vi.stubEnv('npm_config_user_agent', 'npm/12.0.0 node/v26.0.0 darwin arm64');

    await existingRun({
      ...YES,
      answers: {},
    }, questions, depsOf());

    const after = await textsUnder();

    expect(after).toStrictEqual(before);
  });

  it.each([
    [
      'the name package.json has now',
      'acme-workspace',
      '# acme-workspace\n',
    ],
    [
      'the directory\'s for a name npm refuses',
      'Not A Name',
      '# shop\n',
    ],
  ])('titles a new README with %s', async (_, name, title) => {
    await createIn('--target', 'vite-react');
    await writeFile(join(root, 'package.json'), JSON.stringify({ name }));
    await rm(join(root, 'README.md'));
    await existingRun(YES, questions, depsOf());

    const readme = await textOf('README.md');
    const manifest = await textOf('package.json');

    expect(readme).toContain(title);
    expect(manifest).toContain(`"name": "${name}"`);
  });

  it('names the answer flags it leaves out for the recorded answers', async () => {
    await createIn('--target', 'typescript');

    const flagged = depsOf();
    const bare = depsOf();

    await existingRun({
      ...YES,
      answers: {
        typeSafety: 'relaxed',
        target: 'next',
      },
    }, questions, flagged);

    await existingRun({
      ...YES,
      answers: {},
    }, questions, bare);

    const record = await textOf('linteljs.config.json');
    const [flaggedNotice] = noticesOf(flagged);
    const bareNotices = noticesOf(bare);

    expect(record).toContain('"target": "typescript"');

    expect(flaggedNotice).toBe('--target, --type-safety not used: '
      + 'the answers are the ones linteljs.config.json records.');

    expect(bareNotices).not.toContainEqual(expect.stringContaining('not used'));
  });

  it('installs on the recorded manager unless told not to', async () => {
    vi.mocked(runSpawn).mockResolvedValue({
      status: 0,
      output: '',
    });

    await createIn('--target', 'vite-react');
    vi.stubEnv('npm_config_user_agent', 'npm/12.0.0 node/v26.0.0 darwin arm64');

    await existingRun({
      ...YES,
      install: true,
    }, questions, depsOf());

    const [first] = vi.mocked(runSpawn).mock.calls;

    expect(first?.slice(0, 2)).toStrictEqual(['pnpm', ['install']]);
  });

  it('refuses a monorepo', async () => {
    await createIn('--project', 'web');

    const running = existingRun(YES, questions, depsOf());

    await expect(running).rejects.toThrow(
      '--existing runs in a single repo, and linteljs.config.json here records a monorepo: '
      + 'sync updates it, and --add writes one more project.',
    );
  });
});
