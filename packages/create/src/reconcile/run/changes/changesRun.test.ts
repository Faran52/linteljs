import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Content } from '@utils/contentUtils';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { type Change, type World } from '../../types';

import { changesRun, isBirthOnly } from './changesRun';

const BLOCK = '<!-- linteljs:begin -->\nours\n<!-- linteljs:end -->\n';

const EMPTY: Tree = {
  writes: [],
  projects: [
    {
      dir: '.',
      shares: [],
    },
  ],
};

const writeOf = (path: string, content: Content): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source: 'shells/react/base',
  };

  return write;
};

const changesOf = (path: string, content: Content, current: Content | null): Change[] => {
  const tree: Tree = {
    writes: [writeOf(path, content)],
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  };
  const world: World = new Map([[path, current]]);

  return changesRun(tree, world);
};

describe('isBirthOnly', () => {
  it.each([
    ['vite.config.ts', true],
    ['apps/web/vite.config.ts', true],
    ['tsconfig.json', false],
    ['commitlint.config.js', false],
  ])('reads the policy of %s', (path, expected) => {
    const answer = isBirthOnly(path);

    expect(answer).toBe(expected);
  });
});

describe('changesRun', () => {
  it('creates an absent file whatever its policy', () => {
    const changes = changesOf('src/main.ts', 'new\n', null);

    expect(changes).toStrictEqual([
      {
        kind: 'create',
        path: 'src/main.ts',
        content: 'new\n',
        needsApproval: false,
      },
    ]);
  });

  it('creates an image, leaves the same one alone and asks before it replaces another', () => {
    const ours = Buffer.from([0x89, 0x50]);
    const created = changesOf('public/icon.png', ours, null);
    const kept = changesOf('public/icon.png', ours, Buffer.from(ours));
    const replaced = changesOf('public/icon.png', ours, Buffer.from([0x89, 0x51]));

    expect(created).toStrictEqual([
      {
        kind: 'create',
        path: 'public/icon.png',
        content: ours,
        needsApproval: false,
      },
    ]);

    expect(kept).toStrictEqual([]);

    expect(replaced).toStrictEqual([
      {
        kind: 'conflict',
        path: 'public/icon.png',
        content: ours,
        needsApproval: true,
      },
    ]);
  });

  it('asks before it replaces a merged file that is not UTF-8', () => {
    const latin = Buffer.from('caf\u00E9/\n', 'latin1');
    const changes = changesOf('.gitignore', 'dist/\n', latin);

    expect(changes).toStrictEqual([
      {
        kind: 'conflict',
        path: '.gitignore',
        content: 'dist/\n',
        needsApproval: true,
      },
    ]);
  });

  it('leaves a dropped agent\'s files alone where they are not UTF-8', () => {
    const block = Buffer.from(`caf\u00E9\n${BLOCK}`, 'latin1');
    const world: World = new Map([['AGENTS.md', block], ['CLAUDE.md', block]]);
    const changes = changesRun(EMPTY, world);

    expect(changes).toStrictEqual([]);
  });

  it('creates a file the World never read', () => {
    const tree: Tree = {
      writes: [writeOf('README.md', 'r\n')],
      projects: [
        {
          dir: '.',
          shares: [],
        },
      ],
    };
    const changes = changesRun(tree, new Map());
    const kinds = changes
      .map((change) => {
        return change.kind;
      });

    expect(kinds).toStrictEqual(['create']);
  });

  it.each([
    'eslint.config.ts',
    'src/main.ts',
    '.gitignore',
    'apps/web/package.json',
  ])('makes no Change for %s when its bytes are identical', (path) => {
    const changes = changesOf(path, 'same\n', 'same\n');

    expect(changes).toStrictEqual([]);
  });

  it.each([
    'plugins/linteljs/.claude-plugin/plugin.json',
    '.claude/rules/testing.md',
    'linteljs.config.json',
    'tsconfig.linteljs.json',
    'apps/web/.claude/rules/testing.md',
    '.github/instructions/linteljs-testing.instructions.md',
    '.github/hooks/linteljs.json',
    'plugins/linteljs/hooks/codexHooks.json',
    '.cursor/rules/linteljs-testing.mdc',
    '.agents/rules/linteljs-testing.md',
  ])('updates the owned %s without asking', (path) => {
    const changes = changesOf(path, 'new\n', 'old\n');

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path,
        content: 'new\n',
        needsApproval: false,
      },
    ]);
  });

  it.each([
    'src/main.ts',
    'src/.hidden/a.ts',
    'src/apps/web/config/linteljs.ts',
    'apps/x/src/a.ts',
    'README.md',
    'CLAUDE.md',
    'apps/web/CLAUDE.md',
    'index.html',
    'angular.json',
    'app.json',
    'app.config.ts',
    'tsdown.config.ts',
    'jest.config.js',
    'packages/ui/jest.config.ts',
    'playwright.config.ts',
    'e2e/home.spec.ts',
    'e2e/tsconfig.json',
    'vite.config.ts',
    'apps/web/vite.config.mjs',
    'vitest.config.ts',
    'astro.config.mjs',
    'next.config.ts',
    'next.config.mjs',
    'nuxt.config.ts',
    'react-router.config.ts',
    'metro.config.js',
    'apps/mobile/metro.config.cjs',
    '.babelrc',
    'apps/web/.babelrc',
    '.github/workflows/ci.yml',
    '__mocks__/setupTests.ts',
    'apps/web/__mocks__/setupTests.tsx',
    'manifest.json',
    'manifest.firefox.json',
    'apps/ext/manifest.chrome.json',
  ])('leaves the birth-only %s alone once present', (path) => {
    const changes = changesOf(path, 'new\n', 'old\n');

    expect(changes).toStrictEqual([]);
  });

  it('asks before replacing a tsconfig adapted to the project, in a starter folder too', () => {
    const path = 'e2e/tsconfig.json';
    const write: TreeWrite = {
      path,
      content: 'new\n',
      source: 'reconcile/run/tsconfig',
    };
    const tree: Tree = {
      ...EMPTY,
      writes: [write],
    };
    const changes = changesRun(tree, new Map([[path, 'old\n']]));

    expect(changes).toStrictEqual([
      {
        kind: 'conflict',
        path,
        content: 'new\n',
        needsApproval: true,
      },
    ]);
  });

  it.each([
    'eslint.config.ts',
    'src/typings/env.d.ts',
    'apps/x/src/typings/t.d.ts',
    'docs/README.md',
    'apps/x/y/src/a.ts',
    'jest.config.d/a.js',
    'README.md.orig',
    'srcfile.ts',
    'manifest.json.bak',
    'public/manifest.json',
    'scripts/lib/build.ts',
    '.husky/pre-commit',
    'packages/ui/scripts/build.ts',
    'src/config/linteljs.ts',
    'apps/web/src/config/linteljs.ts',
    // Its merge answers null: neither text holds the project's lists.
    'scripts/checkBannedPatterns.ts',
  ])('asks before replacing %s', (path) => {
    const changes = changesOf(path, 'new\n', 'old\n');

    expect(changes).toStrictEqual([
      {
        kind: 'conflict',
        path,
        content: 'new\n',
        needsApproval: true,
      },
    ]);
  });

  it.each([
    '.gitignore',
    'apps/web/.gitignore',
  ])('updates the merged %s with the merged text', (path) => {
    const changes = changesOf(path, 'dist\ncoverage\n', 'mine\ndist\n');

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path,
        content: 'mine\ndist\ncoverage\n',
        needsApproval: false,
      },
    ]);
  });

  it('makes no Change when the merge keeps the file as it is', () => {
    const changes = changesOf('.gitignore', 'dist\n', 'mine\ndist\n');

    expect(changes).toStrictEqual([]);
  });

  it.each([
    'package.json',
    'apps/web/package.json',
  ])('updates the merged %s with the merged manifest', (path) => {
    const changes = changesOf(path, '{"private":true}\n', '{"name":"mine"}\n');

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path,
        content: '{\n  "name": "mine",\n  "private": true\n}\n',
        needsApproval: false,
      },
    ]);
  });

  it.each([
    'AGENTS.md',
    'apps/web/AGENTS.md',
  ])('updates the block of the merged %s and keeps the text around it', (path) => {
    const tree = '<!-- linteljs:begin -->\nnew\n<!-- linteljs:end -->\n';
    const changes = changesOf(path, tree, `# Mine\n\n${tree.replace('new', 'old')}\nafter\n`);

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path,
        content: `# Mine\n\n${tree}\nafter\n`,
        needsApproval: false,
      },
    ]);
  });

  it('updates the merged .gemini/settings.json and keeps the other settings', () => {
    const path = '.gemini/settings.json';
    const changes = changesOf(path, '{"context":{"fileName":["AGENTS.md"]}}', '{"ui":{}}');
    const merged = {
      ui: {},
      context: { fileName: ['AGENTS.md'] },
      hooks: {},
    };

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path,
        content: `${JSON.stringify(merged, null, 2)}\n`,
        needsApproval: false,
      },
    ]);
  });

  it('keeps the permissions, env and hooks of .claude/settings.json when a sync adds ours', () => {
    const path = '.claude/settings.json';
    const own = {
      permissions: { allow: ['Bash(ls)'] },
      env: { A: '1' },
      hooks: { Stop: [{ hooks: [] }] },
    };
    const ours = { includeCoAuthoredBy: false };
    const tree = JSON.stringify(ours);
    const current = JSON.stringify(own);
    const changes = changesOf(path, tree, current);
    const merged = {
      ...own,
      ...ours,
      enabledPlugins: {},
      extraKnownMarketplaces: {},
    };

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path,
        content: `${JSON.stringify(merged, null, 2)}\n`,
        needsApproval: false,
      },
    ]);
  });

  it('keeps the hooks of .cursor/hooks.json when a sync adds ours', () => {
    const path = '.cursor/hooks.json';
    const own = { command: 'node own.ts' };
    const ours = { command: 'node plugins/linteljs/hooks/gitSafetyGuardHook.ts' };
    const tree = JSON.stringify({ hooks: { stop: [ours] } });
    const current = JSON.stringify({ hooks: { stop: [own] } });
    const changes = changesOf(path, tree, current);
    const merged = { hooks: { stop: [own, ours] } };

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path,
        content: `${JSON.stringify(merged, null, 2)}\n`,
        needsApproval: false,
      },
    ]);
  });

  it('keeps the plugins of .agents/plugins/marketplace.json when a sync adds ours', () => {
    const path = '.agents/plugins/marketplace.json';
    const own = { name: 'own' };
    const ours = { name: 'linteljs' };
    const tree = JSON.stringify({ plugins: [ours] });
    const current = JSON.stringify({ plugins: [own] });
    const changes = changesOf(path, tree, current);
    const merged = { plugins: [own, ours] };

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path,
        content: `${JSON.stringify(merged, null, 2)}\n`,
        needsApproval: false,
      },
    ]);
  });

  it.each([
    '.agents/plugins/marketplace.json',
    '.claude/settings.json',
    '.cursor/hooks.json',
    '.gemini/settings.json',
    'package.json',
    'apps/web/package.json',
  ])('refuses a commented %s, naming it', (path) => {
    expect(() => {
      return changesOf(path, '{}', '{ // mine\n}');
    }).toThrow(new SyntaxError(`${path} must be plain JSON, with no comments or trailing commas`));
  });

  it('names the file a merge refuses', () => {
    expect(() => {
      return changesOf('.claude/settings.json', '{}', '[]');
    }).toThrow(new TypeError('.claude/settings.json must hold an object'));
  });

  it.each([
    [
      '.yarnrc.yml',
      'enableScripts: true\n',
      'yarnPath: a.cjs\n',
      'yarnPath: a.cjs\nenableScripts: true\n',
    ],
    [
      'bunfig.toml',
      '[install]\nexact = true\n',
      '[install]\nauto = "x"\n',
      '[install]\nauto = "x"\nexact = true\n',
    ],
  ])('updates the merged %s without asking', (path, content, current, merged) => {
    const changes = changesOf(path, content, current);

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path,
        content: merged,
        needsApproval: false,
      },
    ]);
  });

  it('updates the merged pnpm-workspace.yaml with the merged workspace', () => {
    const changes = changesOf('pnpm-workspace.yaml', "overrides:\n  'a': '1'\n", 'linkWorkspacePackages: true\n');

    expect(changes).toStrictEqual([
      {
        kind: 'update',
        path: 'pnpm-workspace.yaml',
        content: "linkWorkspacePackages: true\n\noverrides:\n  'a': '1'\n",
        needsApproval: false,
      },
    ]);
  });

  it('throws for a path the Tree writes twice', () => {
    const tree: Tree = {
      writes: [
        writeOf('a.txt', 'a\n'),
        writeOf('b.txt', 'b\n'),
        writeOf('a.txt', 'c\n'),
      ],
      projects: [
        {
          dir: '.',
          shares: [],
        },
      ],
    };
    const world: World = new Map();

    const run = (): Change[] => {
      return changesRun(tree, world);
    };

    expect(run).toThrow(new TypeError('The Tree writes a.txt twice'));
  });

  it('removes our files the Tree no longer writes, after every write, and no file of the project', () => {
    const rule = '.cursor/rules/linteljs-testing.mdc';
    const tree: Tree = {
      writes: [writeOf(rule, 'a\n'), writeOf('README.md', 'r\n')],
      projects: [
        {
          dir: '.',
          shares: [],
        },
      ],
    };
    const world: World = new Map([
      ['.cursor/rules/mine.mdc', 'mine\n'],
      ['.cursor/rules/linteljs-hooks-order.mdc', 'edited\n'],
      [rule, 'a\n'],
      ['src/a.ts', 'a\n'],
    ]);
    const changes = changesRun(tree, world);

    expect(changes).toStrictEqual([
      {
        kind: 'create',
        path: 'README.md',
        content: 'r\n',
        needsApproval: false,
      },
      {
        kind: 'remove',
        path: '.cursor/rules/linteljs-hooks-order.mdc',
        needsApproval: false,
      },
    ]);
  });

  it.each([
    ['.claude/settings.json', '{"enabledPlugins":{"linteljs@linteljs":true}}'],
    ['.cursor/hooks.json', '{"version":1,"hooks":{"stop":[{"command":"node plugins/linteljs/hooks/a.ts"}]}}'],
    ['.gemini/settings.json', '{"hooks":{"stop":[{"command":"node plugins/linteljs/hooks/a.ts"}]}}'],
    ['.agents/plugins/marketplace.json', '{"plugins":[{"name":"linteljs"}]}'],
    ['AGENTS.md', BLOCK],
    ['apps/web/AGENTS.md', BLOCK],
  ])('removes a %s that holds ours alone once its agent is dropped', (path, current) => {
    const changes = changesRun(EMPTY, new Map([[path, current]]));

    expect(changes).toStrictEqual([
      {
        kind: 'remove',
        path,
        needsApproval: false,
      },
    ]);
  });

  it('takes our entries out of the file of a dropped agent once, between the writes and the removals', () => {
    const rule = '.cursor/rules/linteljs-testing.mdc';
    const path = 'AGENTS.md';
    const tree: Tree = {
      writes: [writeOf('README.md', 'r\n')],
      projects: [
        {
          dir: '.',
          shares: [],
        },
      ],
    };
    const world: World = new Map([[rule, 'a\n'], [path, `# Mine\n\n${BLOCK}`]]);
    const changes = changesRun(tree, world);
    const again = changesRun(EMPTY, new Map([[path, '# Mine\n']]));

    expect(changes).toStrictEqual([
      {
        kind: 'create',
        path: 'README.md',
        content: 'r\n',
        needsApproval: false,
      },
      {
        kind: 'update',
        path,
        content: '# Mine\n',
        needsApproval: false,
      },
      {
        kind: 'remove',
        path: rule,
        needsApproval: false,
      },
    ]);

    expect(again).toStrictEqual([]);
  });

  it.each(['', 'apps/web/'])('removes the %sCLAUDE.md that only imports the AGENTS.md it removes', (dir) => {
    const world: World = new Map([[`${dir}AGENTS.md`, BLOCK], [`${dir}CLAUDE.md`, '@AGENTS.md\n']]);
    const changes = changesRun(EMPTY, world);

    expect(changes).toStrictEqual([
      {
        kind: 'remove',
        path: `${dir}AGENTS.md`,
        needsApproval: false,
      },
      {
        kind: 'remove',
        path: `${dir}CLAUDE.md`,
        needsApproval: false,
      },
    ]);
  });

  it.each([
    [
      'has text of its own',
      BLOCK,
      '@AGENTS.md\n\n# Mine\n',
    ],
    [
      'is beside an AGENTS.md that keeps its own text',
      `# Mine\n\n${BLOCK}`,
      '@AGENTS.md\n',
    ],
    [
      'is beside an AGENTS.md with nothing of ours',
      '# Mine\n',
      '@AGENTS.md\n',
    ],
    [
      'is gone',
      BLOCK,
      null,
    ],
  ])('leaves a CLAUDE.md that %s', (_, agentsMd, claudeMd) => {
    const world: World = new Map([['AGENTS.md', agentsMd], ['CLAUDE.md', claudeMd]]);
    const paths = changesRun(EMPTY, world)
      .map(({ path }) => {
        return path;
      });

    expect(paths).not.toContain('CLAUDE.md');
  });

  it('leaves a CLAUDE.md beside a removed file that is not an AGENTS.md', () => {
    const world: World = new Map([
      ['.claude/settings.json', '{"enabledPlugins":{"linteljs@linteljs":true}}'],
      ['.claude/CLAUDE.md', '@AGENTS.md\n'],
    ]);
    const changes = changesRun(EMPTY, world);

    expect(changes).toHaveLength(1);
  });

  it('leaves the AGENTS.md of a project the Tree does not write while the root one is written', () => {
    const tree: Tree = {
      writes: [writeOf('AGENTS.md', BLOCK)],
      projects: [
        {
          dir: '.',
          shares: [],
        },
      ],
    };
    const world: World = new Map([['AGENTS.md', BLOCK], ['apps/web/AGENTS.md', BLOCK]]);
    const changes = changesRun(tree, world);

    expect(changes).toStrictEqual([]);
  });

  it('leaves an AGENTS.md the Tree writes below the root alone', () => {
    const path = 'apps/web/AGENTS.md';
    const changes = changesOf(path, BLOCK, BLOCK);

    expect(changes).toStrictEqual([]);
  });

  it('never reads a commented settings file that does not name linteljs', () => {
    const world: World = new Map([['.gemini/settings.json', '{ // mine\n}'], ['.cursor/hooks.json', null]]);
    const changes = changesRun(EMPTY, world);

    expect(changes).toStrictEqual([]);
  });

  it('keeps a file that names linteljs and holds no entry of ours', () => {
    const changes = changesRun(EMPTY, new Map([['AGENTS.md', 'Uses linteljs.\n']]));

    expect(changes).toStrictEqual([]);
  });

  it('answers one Change per write, in Tree order', () => {
    const tree: Tree = {
      writes: [
        writeOf('b.txt', 'b\n'),
        writeOf('a.txt', 'a\n'),
      ],
      projects: [
        {
          dir: '.',
          shares: [],
        },
      ],
    };
    const world: World = new Map([['b.txt', null], ['a.txt', null]]);
    const paths = changesRun(tree, world)
      .map((change) => {
        return change.path;
      });

    expect(paths).toStrictEqual(['b.txt', 'a.txt']);
  });
});
