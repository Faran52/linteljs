import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Host, type PackageManager } from '@config/types';

import { textOf } from '@utils/contentUtils';

import { NAME_TOKEN, type TreeWrite } from '../../../../verify/constants';
import { type Drawn } from '../../../read/drawer/drawerReader';
import { type Share } from '../../../utils/shareUtils';
import { VERSIONS } from '../constants';

import {
  namedOf,
  overriddenBy,
  rootRecordedOf,
  rootToolingOf,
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

describe('namedOf', () => {
  it('fills the token with the package name in a package.json, and with the name elsewhere', () => {
    const writes = [writeOf('apps/web/package.json', NAME_TOKEN), writeOf('README.md', `# ${NAME_TOKEN}`)];
    const scoped = namedOf(writes, 'web', '@acme/web');
    const plain = namedOf(writes, 'web');

    expect(scoped).toEqual([writeOf('apps/web/package.json', '@acme/web'), writeOf('README.md', '# web')]);
    expect(plain).toEqual([writeOf('apps/web/package.json', 'web'), writeOf('README.md', '# web')]);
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

describe('rootRecordedOf', () => {
  it('records the manager beside the install settings it reads', () => {
    const recorded = rootRecordedOf({ package: { name: 'shop-workspace' } }, { allowBuilds: ['msw'] }, hostOf('npm'));

    expect(recorded).toMatchObject({
      package: {
        name: 'shop-workspace',
        packageManager: 'npm@12.9.0',
        allowScripts: { msw: true },
      },
    });
  });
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

  const writtenBy = (packageManager: PackageManager, common: Share): Record<string, string> => {
    const workspace = {
      root: drawnOf({ package: { name: 'shop-workspace' } }),
      project: drawnOf({}),
      common,
    };
    const writes = workspaceWritesOf(hostOf(packageManager), workspace, PROJECTS, [writeOf('tsconfig.json', '{}')]);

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
      common: {},
    };
    const writes = workspaceWritesOf(hostOf('npm'), workspace, projects, []);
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
