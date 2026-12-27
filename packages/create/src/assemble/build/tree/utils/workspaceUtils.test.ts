import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Host, type PackageManager } from '@config/types';

import { textOf } from '@utils/contentUtils';

import { type PlannedWorkspace } from '@resolve/types';

import {
  NAME_TOKEN,
  SCRIPTS_TOKEN,
  type TreeWrite,
} from '../../../../verify/constants';
import { type Drawn } from '../../../read/drawer/drawerReader';
import { type Share } from '../../../utils/shareUtils';
import { VERSIONS } from '../constants';

import {
  isCatalogued,
  namedOf,
  overriddenBy,
  rootToolingOf,
  scriptsFrom,
  withSharedPins,
  workspaceWritesOf,
} from './workspaceUtils';

const writeOf = (path: string, content: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source: 'test',
  };

  return write;
};

describe('overriddenBy', () => {
  it('drops each write an override shares a path with, keeps the rest in order and appends the overrides', () => {
    const writes = [
      writeOf('a.ts', 'a'),
      writeOf('b.ts', 'b'),
      writeOf('c.ts', 'c'),
    ];
    const overrides = [writeOf('b.ts', 'B'), writeOf('d.ts', 'D')];
    const replaced = overriddenBy(writes, overrides);

    expect(replaced).toEqual([
      writeOf('a.ts', 'a'),
      writeOf('c.ts', 'c'),
      writeOf('b.ts', 'B'),
      writeOf('d.ts', 'D'),
    ]);
  });
});

describe('scriptsFrom', () => {
  it.each([
    ['apps/web', '../../scripts'],
    ['.', 'scripts'],
  ])('leads from %s to the root\'s scripts', (dir, expected) => {
    const scripts = scriptsFrom(dir);

    expect(scripts).toBe(expected);
  });
});

describe('namedOf', () => {
  it('fills the token with the package name in a package.json, and with the name elsewhere', () => {
    const writes = [writeOf('apps/web/package.json', NAME_TOKEN), writeOf('README.md', `# ${NAME_TOKEN}`)];
    const scoped = namedOf(writes, 'web', '@acme/web');
    const plain = namedOf(writes, 'web');

    expect(scoped).toEqual([writeOf('apps/web/package.json', '@acme/web'), writeOf('README.md', '# web')]);
    expect(plain).toEqual([writeOf('apps/web/package.json', 'web'), writeOf('README.md', '# web')]);
  });

  it('fills the scripts token with the way given, and with the root\'s own otherwise', () => {
    const writes = [writeOf('a.js', SCRIPTS_TOKEN)];
    const member = namedOf(writes, 'web', 'web', '../../scripts');
    const root = namedOf(writes, 'web');

    expect(member).toEqual([writeOf('a.js', '../../scripts')]);
    expect(root).toEqual([writeOf('a.js', 'scripts')]);
  });

  it('leaves bytes that spell the token alone', () => {
    const bytes = Buffer.from(`\u00FF${NAME_TOKEN}`, 'latin1');
    const image: TreeWrite = {
      path: 'icon.png',
      content: bytes,
      source: 'shells/demo/base/icon.png',
    };
    const named = namedOf([image], 'web');

    expect(named).toEqual([image]);
  });
});

const hostOf = (packageManager: PackageManager): Host => {
  const host: Host = {
    packageManager,
    packageManagerVersion: '12.9.0',
    nodeVersion: '26.0.0',
  };

  return host;
};

const plannedOf = (packageManager: PackageManager): PlannedWorkspace => {
  const planned: PlannedWorkspace = {
    name: 'shop',
    packageName: 'shop',
    isMonorepo: true,
    ...hostOf(packageManager),
  };

  return planned;
};

const drawnOf = (share: Share): Drawn => {
  const drawn: Drawn = {
    name: 'demo',
    files: [],
    share,
  };

  return drawn;
};

const contentsOf = (writes: readonly TreeWrite[]): Record<string, string> => {
  const entries = writes
    .map(({ path, content }) => {
      const entry: [string, string] = [path, textOf(content)];

      return entry;
    });

  return Object.fromEntries(entries);
};

it.each<[PackageManager, boolean, boolean]>([
  [
    'pnpm',
    true,
    true,
  ],
  [
    'npm',
    true,
    false,
  ],
  [
    'pnpm',
    false,
    false,
  ],
])('reads whether %s holds a catalog, in a monorepo: %s', (packageManager, isMonorepo, expected) => {
  const catalogued = isCatalogued({
    ...plannedOf(packageManager),
    isMonorepo,
  });

  expect(catalogued).toBe(expected);
});

it('has every project install what one shell pins', () => {
  const projects = [{ share: { dependencies: ['react'] } }, { share: { versions: { react: '19.3.0' } } }];
  const pinned = withSharedPins(projects);

  expect(pinned).toStrictEqual([
    {
      share: {
        dependencies: ['react'],
        versions: { react: '19.3.0' },
      },
    },
    { share: { versions: { react: '19.3.0' } } },
  ]);
});

describe('workspaceWritesOf', () => {
  const HUSKY = drawnOf({ devDependencies: ['husky'] });
  const PROJECTS = [
    {
      project: HUSKY,
      share: {
        port: 1,
        dependencies: ['react'],
        allowBuilds: ['msw'],
      },
    },
    {
      project: HUSKY,
      share: {
        port: 2,
        dependencies: ['react', 'vue'],
        allowBuilds: ['sharp'],
      },
    },
  ];

  const writtenBy = (packageManager: PackageManager, ignored: Share): Record<string, string> => {
    const workspace = {
      root: drawnOf({
        package: { name: 'shop-workspace' },
        ...ignored,
      }),
      project: drawnOf({}),
    };
    const writes = workspaceWritesOf(plannedOf(packageManager), workspace, PROJECTS, [writeOf('tsconfig.json', '{}')]);

    return contentsOf(writes);
  };

  it('writes the root files with the dependencies and builds of every project', () => {
    const written = writtenBy('pnpm', { gitignore: ['dist/'] });
    const catalog = [
      'husky',
      'react',
      'vue',
    ]
      .map((name) => {
        return `  '${name}': '${String(VERSIONS[name])}'\n`;
      })
      .join('');
    const paths = Object.keys(written);

    expect(paths).toEqual([
      'tsconfig.json',
      'package.json',
      'pnpm-workspace.yaml',
      '.gitignore',
    ]);

    expect(written['.gitignore']).toContain('dist/');
    expect(written['package.json']).toContain('"husky": "catalog:"');
    expect(written['package.json']).not.toContain('"vue"');
    expect(written['pnpm-workspace.yaml']).toContain(`catalog:\n${catalog}\n`);
    expect(written['pnpm-workspace.yaml']).toContain("allowBuilds:\n  'msw': true\n  'sharp': true\n");
  });

  it('puts bun\'s catalog and npm\'s allowed scripts in package.json, with no .gitignore to share', () => {
    const bun = writtenBy('bun', {});
    const npm = writtenBy('npm', {});
    const npmPaths = Object.keys(npm);

    expect(bun['package.json']).toContain(`"vue": "${String(VERSIONS['vue'])}"`);
    expect(bun['package.json']).toContain('"trustedDependencies": [\n    "msw",\n    "sharp"\n  ]');
    expect(npm['package.json']).toContain('"allowScripts": {\n    "msw": true,\n    "sharp": true\n  }');
    expect(npmPaths).toEqual(['tsconfig.json', 'package.json']);
  });
});

it.each<[PackageManager, string]>([
  ['pnpm', 'pnpm-workspace.yaml'],
  ['bun', 'bunfig.toml'],
])('writes a single repo\'s package once under %s, with no catalog', (packageManager, managerFile) => {
  const share: Share = {
    package: { name: 'shop' },
    dependencies: ['react'],
    allowBuilds: ['msw'],
  };
  const tooling = drawnOf({ devDependencies: ['husky'] });
  const host: PlannedWorkspace = {
    ...plannedOf(packageManager),
    isMonorepo: false,
  };
  const project = {
    project: tooling,
    share,
  };
  const workspace = {
    root: drawnOf(share),
    project: tooling,
  };
  const written = contentsOf(workspaceWritesOf(host, workspace, [project], []));
  const paths = Object.keys(written);
  const everything = Object.values(written).join('');

  expect(paths).toEqual(['package.json', managerFile]);
  expect(written['package.json']).toContain(`"react": "${String(VERSIONS['react'])}"`);
  expect(written['package.json']).toContain(`"husky": "${String(VERSIONS['husky'])}"`);
  expect(everything).not.toMatch(/catalog|workspaces|packages:/u);
  expect(everything).toContain('msw');
});

describe('workspaceWritesOf with inlang', () => {
  const NONE = drawnOf({});
  const PLAIN = {
    project: NONE,
    share: { devDependencies: ['vite'] },
  };
  const TRANSLATED = {
    project: NONE,
    share: { devDependencies: ['@inlang/plugin-message-format'] },
  };

  it.each([
    [
      'installs the plugin when one project lists it',
      [PLAIN, TRANSLATED],
      true,
    ],
    [
      'installs none when no project lists it',
      [PLAIN, PLAIN],
      false,
    ],
  ])('%s', (_, projects, isInstalled) => {
    const workspace = {
      root: NONE,
      project: NONE,
    };
    const writes = workspaceWritesOf(plannedOf('npm'), workspace, projects, []);
    const packageJson = contentsOf(writes)['package.json'];
    const installed = packageJson?.includes('"@inlang/plugin-message-format"');

    expect(installed).toBe(isInstalled);
  });
});

describe('rootToolingOf', () => {
  const HOOK = writeOf('.husky/pre-commit', 'pnpm check\n');

  it('writes a file every project has once', () => {
    const checker = writeOf('scripts/check.ts', 'check();\n');
    const tooling = rootToolingOf([
      {
        name: 'web',
        tooling: [HOOK],
      },
      {
        name: 'core',
        tooling: [HOOK, checker],
      },
    ]);

    expect(tooling).toEqual([HOOK, checker]);
  });

  it('writes an image every project has once', () => {
    const imageOf = (): TreeWrite => {
      const write: TreeWrite = {
        path: '.github/logo.png',
        content: Buffer.from([0x89, 0x50]),
        source: 'project/.github/logo.png',
      };

      return write;
    };

    const first = imageOf();
    const tooling = rootToolingOf([
      {
        name: 'web',
        tooling: [first],
      },
      {
        name: 'core',
        tooling: [imageOf()],
      },
    ]);

    expect(tooling).toEqual([first]);
  });

  it('refuses two texts for one path, naming both projects', () => {
    const other = writeOf('.husky/pre-commit', 'npm run check\n');

    const writing = (): void => {
      rootToolingOf([
        {
          name: 'web',
          tooling: [HOOK],
        },
        {
          name: 'core',
          tooling: [other],
        },
      ]);
    };

    expect(writing).toThrow('web and core each write their own .husky/pre-commit at the root');
  });
});
