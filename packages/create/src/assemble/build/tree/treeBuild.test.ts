import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { pick } from 'es-toolkit';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { type Host } from '@config/types';
import { QUESTIONS as VOCABULARY } from '@config/vocabulary';

import { type Content, textOf } from '@utils/contentUtils';
import {
  isJsonObject,
  keysOf,
  parsedAs,
} from '@utils/objectUtils';
import { rankOf } from '@utils/versionUtils';

import { type Catalog, catalogReader } from '@choices/read/catalog/catalogReader';
import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import {
  type Answered,
  manifestReader,
  type Question,
} from '@choices/read/manifest/manifestReader';
import { configRecord } from '@choices/record/config/configRecord';
import { shellOffersOf } from '@choices/utils/shellUtils';
import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve';
import { type Plan, type RawAnswers } from '@resolve/types';

import { pathCollisionCheck } from '../../../verify/check/path-collision/pathCollisionCheck';
import { type Tree, type TreeWrite } from '../../../verify/constants';
import { checksRun } from '../../../verify/run/checks/checksRun';
import { DISK, type DiskPort } from '../../read/drawer/drawerReader';
import {
  isShare,
  type Share,
  shareOf,
  stringRecordOf,
  stringsOf,
} from '../../utils/shareUtils';
import { expoConfigWriter } from '../../write/expo-config/expoConfigWriter';

import { VERSIONS } from './constants';
import {
  selectionBuild,
  selectionOf,
  treeBuild,
} from './treeBuild';
import { rootScriptsIn } from './utils/scriptUtils';

interface Manifest {
  name: string;
  version: string;
  devDependencies: Record<string, string>;
}

const vanished = new Set<string>();

const contentOf = (tree: Tree, path: string): string | undefined => {
  const found = tree.writes
    .find((write) => {
      return write.path === path;
    });

  return found === undefined ? undefined : textOf(found.content);
};

// The first project's writes, at their paths under its own directory.
const ownTreeOf = (tree: Tree): Tree => {
  const dir = `${String(tree.projects[0]?.dir)}/`;
  const writes = tree.writes
    .filter(({ path }) => {
      return path.startsWith(dir);
    })
    .map((write) => {
      const own: TreeWrite = {
        ...write,
        path: write.path.slice(dir.length),
      };

      return own;
    });
  const own: Tree = {
    ...tree,
    writes,
  };

  return own;
};

vi.mock('@disk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@disk')>();

  const contentIfPresent = async (path: string): Promise<Content | null> => {
    return vanished.has(path) ? null : await actual.contentIfPresent(path);
  };

  const mocked = {
    ...actual,
    contentIfPresent,
  };

  return mocked;
});

const SHELL_SHARE = {
  layers: ['shared', 'kit'],
  platform: 'web',
  place: {
    lib: 'src/lib',
    ui: 'src/components/ui',
    naming: 'camel',
    tests: '.test',
  },
};

const TREE: Record<string, string> = {
  'shells/demo/share.json': JSON.stringify(SHELL_SHARE),
  'shells/demo/base/index.html': '<html></html>\n',
  'shells/demo/base/src/main.ts': 'import \'./lib/a\';\n',
  'shells/demo/styling/extra/share.json': '{ "layers": ["extra"] }',
  'shells/demo/styling/plain/share.json': '{ "layers": ["plain"] }',
  'shared/tsconfig.json': '{}\n',
  'shared/lib/a.ts': 'import b from \'../ui/b\';\n',
  'shared/platform/web/lib/web.ts': 'export const web = 1;\n',
  'shared/platform/native/lib/native.ts': 'export const native = 1;\n',
  'kit/share.json': '{ "port": 1 }',
  'kit/lib/dup.ts': 'export const kit = 1;\n',
  'kit/ui/b.ts': 'export default 1;\n',
  'kit/ui/b.test.ts': 'it(\'b\');\n',
  'extra/share.json': '{ "port": 2 }',
  'extra/lib/dup.ts': 'export const extra = 1;\n',
  'plain/lib/plain.ts': 'export const plain = 1;\n',
  'shells/demo/styling/forms/share.json': '{ "layers": ["forms"] }',
  'forms/libraries/zod/lib/zod.ts': 'export const zod = 1;\n',
  'forms/libraries/zod-off/lib/unchecked.ts': 'export const unchecked = 1;\n',
  'shells/bare/share.json': '{}',
  'shells/bare/base/index.html': '<title>linteljs-project-name</title>\n',
  'shells/keyed/share.json': JSON.stringify({
    eslint: { framework: 'react' },
    gitignore: ['dist', '.env'],
    allowBuilds: ['msw'],
    providers: [],
  }),
  'shells/aliased/share.json': '{ "tsconfig": { "compilerOptions": { "paths": { "@lib/*": ["./src/lib/*"] } } } }',
  'shells/aliased/styling/extra/share.json':
    '{ "tsconfig": { "compilerOptions": { "paths": { "@store/*": ["./src/lib/store/*"] } } } }',
  'shells/pinned/share.json': JSON.stringify({ overrides: [
    {
      parent: 'react-native-css',
      name: 'lightningcss',
    },
  ] }),
  'shells/keyed/styling/extra/share.json': JSON.stringify({
    gitignore: ['.env', 'coverage/'],
    allowBuilds: ['@swc/core'],
    providers: [
      {
        from: '@lib/providers/data/DataProvider',
        name: 'DataProvider',
        order: 300,
      },
    ],
  }),
};

const QUESTIONS: Question[] = [
  {
    key: 'target',
    flag: 'target',
    prompt: 'Target',
    kind: 'choice',
    scope: 'project',
    default: 'demo',
    values: {
      demo: { label: 'Demo' },
      bare: { label: 'Bare' },
      keyed: { label: 'Keyed' },
      pinned: { label: 'Pinned' },
      aliased: { label: 'Aliased' },
    },
  },
  {
    key: 'libraries',
    flag: 'libraries',
    prompt: 'Libraries',
    kind: 'multi',
    scope: 'project',
    default: [],
    values: { zod: { label: 'Zod' } },
  },
];

const HOST: RawAnswers['host'] = {
  packageManager: 'pnpm',
  packageManagerVersion: '12.9.0',
  nodeVersion: '26.0.0',
};

const RECORD = '{\n  "recorded": true\n}\n';

const craftedOf = (shell: string, answers: Answered): Plan => {
  const plan: Plan = {
    workspace: {
      name: 'demo-app',
      packageName: 'demo-app',
      isMonorepo: true,
      ...HOST,
    },
    projects: [
      {
        name: 'demo-app',
        packageName: 'demo-app',
        dir: 'apps/demo-app',
        shell,
        answers,
      },
    ],
    steps: [],
  };

  return plan;
};

const plannedOf = (
  questions: readonly Question[],
  catalog: Catalog,
  answered: Answered,
  directory: string,
  host: Host = HOST,
): Plan => {
  const raw: RawAnswers = {
    directory,
    projects: [{ answered }],
    host,
    install: true,
  };

  return planResolve(raw, questions, () => {
    return catalog;
  });
};

// The crafted shells install nothing, so the catalog is empty.
const PACKAGES = "packages:\n  - 'apps/*'\n  - 'packages/*'\n\ncatalog:\n\n";

const RELEASE_AGE = "minimumReleaseAge: 2880\nminimumReleaseAgeExclude:\n  - '@linteljs/*'\n";

const PACKAGE = {
  name: 'demo-app',
  packageManager: 'pnpm@12.9.0',
  engines: {
    node: '>=22.18.0',
    pnpm: '>=10.26.0',
  },
  devEngines: {
    packageManager: {
      name: 'pnpm',
      onFail: 'error',
    },
  },
};

// The crafted shells install nothing it recommends for.
const EXTENSIONS = '{\n  "recommendations": []\n}\n';

const README: unknown = expect.stringMatching(/^# demo-app\n/u);

const PACKAGE_JSON = `${JSON.stringify(PACKAGE, null, 2)}\n`;

const MEMBER_PACKAGE_JSON = `${JSON.stringify({ name: 'demo-app' }, null, 2)}\n`;

describe('treeBuild on a crafted shell', () => {
  let root = '';

  beforeEach(async () => {
    const prefix = join(tmpdir(), 'tree-build-');

    root = await mkdtemp(prefix);

    const writes = Object.entries(TREE)
      .map(async ([path, text]) => {
        const file = join(root, path);

        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, text);
      });

    await Promise.all(writes);
  });

  afterEach(async () => {
    vanished.clear();

    await rm(root, {
      recursive: true,
      force: true,
    });
  });

  it('writes the layers in order, the value-set layer last, then the shell files unplaced', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    }), RECORD);
    const writes = tree.writes
      .map(({ path, source }) => {
        const write = [path, source.replace(`${root}/`, '')];

        return write;
      });

    expect(writes).toEqual([
      ['apps/demo-app/src/lib/a.ts', 'shared/lib/a.ts'],
      ['apps/demo-app/src/lib/web.ts', 'shared/platform/web/lib/web.ts'],
      ['apps/demo-app/src/lib/dup.ts', 'kit/lib/dup.ts'],
      ['apps/demo-app/src/components/ui/b.test.ts', 'kit/ui/b.test.ts'],
      ['apps/demo-app/src/components/ui/b.ts', 'kit/ui/b.ts'],
      ['apps/demo-app/src/lib/dup.ts', 'extra/lib/dup.ts'],
      ['apps/demo-app/index.html', 'shells/demo/base/index.html'],
      ['apps/demo-app/src/main.ts', 'shells/demo/base/src/main.ts'],
      ['apps/demo-app/package.json', 'assemble/write/package-json'],
      ['package.json', 'assemble/write/package-json'],
      ['pnpm-workspace.yaml', 'assemble/write/pnpm-workspace'],
      ['linteljs.config.json', 'choices/record/config'],
      ['.vscode/extensions.json', 'assemble/write/vscode-extensions'],
      ['README.md', 'assemble/write/readme'],
    ]);
  });

  it('writes the rewritten text where a specifier moved, and the read text elsewhere', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    }), RECORD);
    const contents = tree.writes
      .map(({ content }) => {
        return content;
      });

    expect(contents).toEqual([
      'import b from \'../components/ui/b\';\n',
      TREE['shared/platform/web/lib/web.ts'],
      TREE['kit/lib/dup.ts'],
      TREE['kit/ui/b.test.ts'],
      TREE['kit/ui/b.ts'],
      TREE['extra/lib/dup.ts'],
      TREE['shells/demo/base/index.html'],
      TREE['shells/demo/base/src/main.ts'],
      MEMBER_PACKAGE_JSON,
      PACKAGE_JSON,
      `${PACKAGES}${RELEASE_AGE}`,
      RECORD,
      EXTENSIONS,
      README,
    ]);
  });

  it('keeps one share per folder read, a clash among them unthrown', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    }), RECORD);

    expect(tree.projects[0]?.shares).toEqual([
      {
        source: 'shared',
        share: {},
      },
      {
        source: 'shared/platform/web',
        share: {},
      },
      {
        source: 'kit',
        share: { port: 1 },
      },
      {
        source: 'extra',
        share: { port: 2 },
      },
      {
        source: 'shells/demo',
        share: SHELL_SHARE,
      },
      {
        source: 'shells/demo/base',
        share: {},
      },
      {
        source: 'shells/demo/styling/extra',
        share: { layers: ['extra'] },
      },
    ]);
  });

  it('reads an unanswered question\'s off folder', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'forms',
      testing: 'vitest',
    }), RECORD);
    const sources = tree.writes
      .map(({ source }) => {
        return source.replace(`${root}/`, '');
      });

    expect(sources).toContain('forms/libraries/zod-off/lib/unchecked.ts');
  });

  it('reads no other folder of an unanswered question, as a value or as plain paths', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'forms',
      testing: 'vitest',
    }), RECORD);
    const sources = tree.writes
      .map(({ source }) => {
        return source.replace(`${root}/`, '');
      });

    expect(sources).not.toContain('forms/libraries/zod/lib/zod.ts');
  });

  it('writes a shell with no layers and no place as it stands', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('bare', {
      target: 'bare',
      testing: 'vitest',
    }), RECORD);
    const paths = tree.writes
      .map(({ path }) => {
        return path;
      });

    expect(paths).toEqual([
      'apps/demo-app/index.html',
      'apps/demo-app/package.json',
      'package.json',
      'pnpm-workspace.yaml',
      'linteljs.config.json',
      '.vscode/extensions.json',
      'README.md',
    ]);
  });

  it('replaces the name token in every write with the project name', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('bare', {
      target: 'bare',
      testing: 'vitest',
    }), RECORD);
    const contents = tree.writes
      .map(({ content }) => {
        return content;
      });

    expect(contents).toEqual([
      '<title>demo-app</title>\n',
      MEMBER_PACKAGE_JSON,
      PACKAGE_JSON,
      `${PACKAGES}${RELEASE_AGE}`,
      RECORD,
      EXTENSIONS,
      README,
    ]);
  });

  it('carries the images as their bytes', async () => {
    const bytes = Buffer.from([
      0x89,
      0x50,
      0xFF,
    ]);
    await writeFile(join(root, 'kit/ui/logo.png'), bytes);
    await writeFile(join(root, 'shells/demo/base/icon.png'), bytes);

    const tree = await treeBuild(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    }), RECORD);
    const images = tree.writes
      .filter(({ path }) => {
        return path.endsWith('.png');
      })
      .map(({ content }) => {
        return content;
      });

    expect(images).toEqual([bytes, bytes]);
  });

  it('writes each keyed generated file from the folded share, in folder order without repeats', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('keyed', {
      target: 'keyed',
      styling: 'extra',
      testing: 'vitest',
    }), RECORD);
    const generated = tree.writes
      .map(({
        path,
        content,
        source,
      }) => {
        const write = [
          path,
          content,
          source,
        ];

        return write;
      });
    const eslintConfig = [
      "import { linteljs } from '@linteljs/eslint-config';",
      '',
      'const config = await linteljs({',
      '  root: import.meta.dirname,',
      "  framework: 'react',",
      '});',
      '',
      'export default config;',
      '',
    ].join('\n');

    expect(generated).toEqual([
      [
        'apps/demo-app/package.json',
        MEMBER_PACKAGE_JSON,
        'assemble/write/package-json',
      ],
      [
        'apps/demo-app/eslint.config.ts',
        eslintConfig,
        'assemble/write/eslint-config',
      ],
      [
        'apps/demo-app/.gitignore',
        'dist\n.env\ncoverage/\n',
        'assemble/write/gitignore',
      ],
      [
        'apps/demo-app/src/lib/providers/AppProviders.tsx',
        expect.stringContaining('  return <DataProvider>{children}</DataProvider>;'),
        'assemble/write/providers',
      ],
      [
        'package.json',
        PACKAGE_JSON,
        'assemble/write/package-json',
      ],
      [
        'pnpm-workspace.yaml',
        `${PACKAGES}allowBuilds:\n  '@swc/core': true\n  'msw': true\n\n${RELEASE_AGE}`,
        'assemble/write/pnpm-workspace',
      ],
      [
        'linteljs.config.json',
        RECORD,
        'choices/record/config',
      ],
      [
        '.vscode/extensions.json',
        EXTENSIONS,
        'assemble/write/vscode-extensions',
      ],
      [
        'README.md',
        README,
        'assemble/write/readme',
      ],
    ]);
  });

  it.each([
    {
      styling: 'extra',
      paths: {
        '@lib/*': ['./src/lib/*'],
        '@store/*': ['./src/lib/store/*'],
      },
    },
    {
      styling: 'plain',
      paths: { '@lib/*': ['./src/lib/*'] },
    },
  ])('writes a folder\'s alias only when the folder is picked: $styling', async ({ styling, paths }) => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('aliased', {
      target: 'aliased',
      styling,
      testing: 'vitest',
    }), RECORD);
    const content = contentOf(tree, 'apps/demo-app/tsconfig.json');
    const tsconfig: unknown = JSON.parse(String(content));

    expect(tsconfig).toEqual({ compilerOptions: { paths } });
  });

  it('writes the release age policy then the overrides for a share with no builds', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('pinned', {
      target: 'pinned',
      testing: 'vitest',
    }), RECORD);
    const workspace = tree.writes
      .find(({ path }) => {
        return path === 'pnpm-workspace.yaml';
      });

    const pin = String(VERSIONS['lightningcss']);
    const expected = `${PACKAGES}${RELEASE_AGE}\noverrides:\n  'react-native-css>lightningcss': '${pin}'\n`;

    expect(workspace?.content).toBe(expected);
  });

  it('lists a different selection when a picked folder changes', async () => {
    const extra = await selectionOf(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    }), RECORD);
    const plain = await selectionOf(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'plain',
      testing: 'vitest',
    }), RECORD);

    expect(extra).not.toEqual(plain);
  });

  it('builds from a selection the tree treeBuild builds', async () => {
    const plan = craftedOf('demo', {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    });
    const selection = await selectionOf(root, QUESTIONS, plan, RECORD);
    const built = await selectionBuild(selection);
    const tree = await treeBuild(root, QUESTIONS, plan, RECORD);

    expect(built).toEqual(tree);
  });

  it('writes a project under its dir, and the workspace files alone at the root', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    }), RECORD);
    const rootPaths = tree.writes
      .map(({ path }) => {
        return path;
      })
      .filter((path) => {
        return !path.startsWith('apps/demo-app/');
      });

    expect(tree.projects[0]?.dir).toBe('apps/demo-app');

    expect(rootPaths).toEqual([
      'package.json',
      'pnpm-workspace.yaml',
      'linteljs.config.json',
      '.vscode/extensions.json',
      'README.md',
    ]);
  });

  it('records the config once, at the root', async () => {
    const tree = await treeBuild(root, QUESTIONS, craftedOf('bare', { target: 'bare' }), RECORD);
    const records = tree.writes
      .filter(({ path }) => {
        return path.endsWith('linteljs.config.json');
      });
    const expected: TreeWrite = {
      path: 'linteljs.config.json',
      content: RECORD,
      source: 'choices/record/config',
    };

    expect(records).toEqual([expected]);
  });

  it('reads every file through the reader it is given', async () => {
    const selection = await selectionOf(root, QUESTIONS, craftedOf('bare', {
      target: 'bare',
      testing: 'vitest',
    }), RECORD);

    const read = async (path: string): Promise<string> => {
      const relative = path.replace(`${root}/`, '');

      return await Promise.resolve(`read ${relative}`);
    };

    const tree = await selectionBuild(selection, read);
    const contents = tree.writes
      .map(({ content }) => {
        return content;
      });

    expect(contents).toEqual([
      'read shells/bare/base/index.html',
      MEMBER_PACKAGE_JSON,
      PACKAGE_JSON,
      `${PACKAGES}${RELEASE_AGE}`,
      RECORD,
      EXTENSIONS,
      README,
    ]);
  });

  it('lists every folder through the disk port it is given', async () => {
    const asked = new Set<string>();
    const disk: DiskPort = {
      directoriesIn: async (path) => {
        asked.add(path);

        return await DISK.directoriesIn(path);
      },
      filesUnder: async (path) => {
        asked.add(path);

        return await DISK.filesUnder(path);
      },
      readIfPresent: async (path) => {
        asked.add(path);

        return await DISK.readIfPresent(path);
      },
    };
    const plan = craftedOf('demo', {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    });

    const selection = await selectionOf(root, QUESTIONS, plan, RECORD, disk);
    const plain = await selectionOf(root, QUESTIONS, plan, RECORD);
    const shell = join(root, 'shells/demo');
    const layer = join(root, 'kit');

    expect(selection).toEqual(plain);
    expect(asked).toContain(shell);
    expect(asked).toContain(layer);
  });

  it('refuses answers with no target', async () => {
    const building = treeBuild(root, QUESTIONS, craftedOf('demo', { target: ['demo'] }), RECORD);

    await expect(building).rejects.toThrow('the answers name no target');
  });

  it('refuses a file gone between listing and reading', async () => {
    const gone = join(root, 'kit/ui/b.ts');

    vanished.add(gone);

    const building = treeBuild(root, QUESTIONS, craftedOf('demo', {
      target: 'demo',
      styling: 'plain',
      testing: 'vitest',
    }), RECORD);

    await expect(building).rejects.toThrow(`${gone} is gone`);
  });
});

it('builds the vite-react tree from its defaults', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');
  const plan = plannedOf(questions, catalog, { target: 'vite-react' }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'src/i18n/i18n.ts',
    'src/lib/utils/statusUtils.ts',
    'index.html',
    'package.json',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const tsconfig = contentOf(tree, 'tsconfig.json');
  const types = [
    '"types": [',
    '      "node",',
    '      "vite/client",',
    '      "vitest/globals"',
    '    ],',
  ].join('\n');

  expect(tsconfig).toContain('"jsx": "react-jsx"');
  expect(tsconfig).toContain(types);
  expect(tsconfig).toContain('"@mocks/*": [');
  expect(tsconfig).toContain('"plugins/linteljs"');
});

describe.each([
  ['msw', 'Thanks. Your message was sent.'],
  ['local', 'Thanks. Nothing was sent, this is a starter.'],
])('the locales of a tree with %s mocking', (mocking, sent) => {
  const localesOf = async (): Promise<TreeWrite[]> => {
    const questions = await manifestReader();
    const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');
    const plan = plannedOf(questions, catalog, {
      target: 'vite-react',
      mocking,
      languages: ['ar', 'zh-CN'],
    }, 'demo-app');
    const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
    const tree = ownTreeOf(built);

    return tree.writes
      .filter(({ path }) => {
        return path.startsWith('src/i18n/locales/');
      });
  };

  it('say what becomes of a message, with no msw key left', async () => {
    const locales = await localesOf();
    const english = locales
      .find(({ path }) => {
        return path === 'src/i18n/locales/en/common.json';
      });
    const twinned = locales
      .filter(({ content }) => {
        return textOf(content).includes('Msw"');
      });

    expect(locales).toHaveLength(3);
    expect(english?.content).toContain(`"contactSent": "${sent}"`);
    expect(twinned).toEqual([]);
  });

  it('keep every other line as its template has it', async () => {
    const locales = await localesOf();
    const changed = locales
      .map(async ({ content, source }) => {
        const template = await readFile(source, 'utf8');
        const lines = new Set(template.split('\n'));

        return textOf(content)
          .split('\n')
          .filter((line) => {
            return !lines.has(line) && !line.startsWith('  "contact');
          });
      });
    const perLocale = await Promise.all(changed);
    const lines = perLocale.flat();

    expect(lines).toEqual([]);
  });
});

it('builds the typescript tree with its build and test configs', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'typescript');
  const plan = plannedOf(questions, catalog, { target: 'typescript' }, 'demo-lib');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  const gitignore = tree.writes
    .find(({ path }) => {
      return path === '.gitignore';
    });
  const expectedGitignore = [
    'node_modules/',
    '.env',
    '.env.*',
    '!.env.example',
    '.DS_Store',
    'coverage/',
    '*.tsbuildinfo',
    'dist',
    '',
  ].join('\n');
  const tsconfig = contentOf(tree, 'tsconfig.json');

  expect(paths).toEqual(expect.arrayContaining([
    'tsdown.config.ts',
    'vitest.config.ts',
    'eslint.config.ts',
  ]));

  expect(gitignore?.content).toBe(expectedGitignore);
  expect(tsconfig).toContain('"lib": [\n      "esnext"\n    ],');
  expect(tsconfig).toContain('"types": [\n      "node",\n      "vitest/globals"\n    ]');
});

it.each([
  {
    styling: 'css',
    mocking: 'local',
    sheets: true,
    stylex: false,
    msw: false,
  },
  {
    styling: 'stylex',
    mocking: 'msw',
    sheets: false,
    stylex: true,
    msw: true,
  },
])('builds the vite-vue tree with its configs and setup under $styling and $mocking', async ({
  styling,
  mocking,
  sheets,
  stylex,
  msw,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-vue');
  const plan = plannedOf(questions, catalog, {
    target: 'vite-vue',
    styling,
    mocking,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'vite.config.ts',
    'vitest.config.ts',
    'index.html',
    '__mocks__/setupTests.ts',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const gitignore = tree.writes
    .find(({ path }) => {
      return path === '.gitignore';
    });
  const eslintConfig = tree.writes
    .find(({ path }) => {
      return path === 'eslint.config.ts';
    });
  const packageJson = contentOf(tree, 'package.json');
  const linted = paths.includes('stylelint.config.js');
  const stylexPlugin = packageJson?.includes('"@stylexjs/unplugin"');
  const mswInit = packageJson?.includes('msw init');

  expect(eslintConfig?.content).toContain('framework: \'vue\'');
  expect(gitignore?.content).toContain('coverage/\n*.tsbuildinfo\ndist\ndist-ssr\n*.local\n');
  expect(linted).toBe(sheets);
  expect(stylexPlugin).toBe(stylex);
  expect(mswInit).toBe(msw);
});

it.each([
  {
    styling: 'css',
    mocking: 'local',
    sheets: true,
    stylex: false,
    msw: false,
  },
  {
    styling: 'stylex',
    mocking: 'msw',
    sheets: false,
    stylex: true,
    msw: true,
  },
])('builds the vite-solid tree with its configs and setup under $styling and $mocking', async ({
  styling,
  mocking,
  sheets,
  stylex,
  msw,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-solid');
  const plan = plannedOf(questions, catalog, {
    target: 'vite-solid',
    styling,
    mocking,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'vite.config.ts',
    'vitest.config.ts',
    'index.html',
    '__mocks__/setupTests.ts',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const gitignore = tree.writes
    .find(({ path }) => {
      return path === '.gitignore';
    });
  const eslintConfig = tree.writes
    .find(({ path }) => {
      return path === 'eslint.config.ts';
    });
  const packageJson = contentOf(tree, 'package.json');
  const linted = paths.includes('stylelint.config.js');
  const stylexPlugin = packageJson?.includes('"@stylexjs/unplugin"');
  const mswInit = packageJson?.includes('msw init');

  expect(eslintConfig?.content).toContain('framework: \'solid\'');
  expect(gitignore?.content).toContain('coverage/\n*.tsbuildinfo\ndist\ndist-ssr\n*.local\n');
  expect(linted).toBe(sheets);
  expect(stylexPlugin).toBe(stylex);
  expect(mswInit).toBe(msw);
});

it.each([
  {
    styling: 'css',
    mocking: 'local',
    sheets: true,
    stylex: false,
    msw: false,
  },
  {
    styling: 'stylex',
    mocking: 'msw',
    sheets: false,
    stylex: true,
    msw: true,
  },
])('builds the next tree with its configs and setup under $styling and $mocking', async ({
  styling,
  mocking,
  sheets,
  stylex,
  msw,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'next');
  const plan = plannedOf(questions, catalog, {
    target: 'next',
    styling,
    mocking,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'vitest.config.ts',
    '__mocks__/setupTests.ts',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const gitignore = tree.writes
    .find(({ path }) => {
      return path === '.gitignore';
    });
  const eslintConfig = tree.writes
    .find(({ path }) => {
      return path === 'eslint.config.ts';
    });
  const packageJson = contentOf(tree, 'package.json');
  const linted = paths.includes('stylelint.config.js');
  const stylexPlugin = packageJson?.includes('"@stylexjs/unplugin"');
  const mswInit = packageJson?.includes('msw init');

  expect(eslintConfig?.content).toContain('framework: \'next\'');
  const nextIgnores = [
    'coverage/',
    '*.tsbuildinfo',
    '/.next/',
    '/out/',
    '/build',
    '*.pem',
    '.vercel',
    'next-env.d.ts',
    '',
  ].join('\n');

  expect(gitignore?.content).toContain(nextIgnores);
  expect(linted).toBe(sheets);
  expect(stylexPlugin).toBe(stylex);
  expect(mswInit).toBe(msw);
});

it.each([
  {
    styling: 'css',
    mocking: 'local',
    msw: false,
  },
  {
    styling: 'tailwind',
    mocking: 'msw',
    msw: true,
  },
])('builds the angular-cli tree with its configs and setup under $styling and $mocking', async ({
  styling,
  mocking,
  msw,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'angular-cli');
  const plan = plannedOf(questions, catalog, {
    target: 'angular-cli',
    styling,
    mocking,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'angular.json',
    'vitest.config.ts',
    '__mocks__/setupTests.ts',
    'stylelint.config.js',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const angularJson = contentOf(tree, 'angular.json');
  const vitestConfig = contentOf(tree, 'vitest.config.ts');
  const setupTests = contentOf(tree, '__mocks__/setupTests.ts');
  const firstSetup = setupTests
    ?.split('\n')
    .at(0);
  const eslintConfig = contentOf(tree, 'eslint.config.ts');
  const gitignore = contentOf(tree, '.gitignore');
  const mswInit = contentOf(tree, 'package.json')?.includes('msw init');
  const angularIgnores = [
    'coverage/',
    '*.tsbuildinfo',
    '/dist',
    '/tmp',
    '/out-tsc',
    '/bazel-out',
    '/.angular/cache',
    '',
  ].join('\n');

  expect(angularJson).toContain('"buildTarget": "demo-app:build:production"');
  expect(vitestConfig).toContain('pool: \'forks\'');
  expect(firstSetup).toBe('import \'./setupAngular\';');
  expect(eslintConfig).toContain('framework: \'angular\'');
  expect(gitignore).toContain(angularIgnores);
  expect(mswInit).toBe(msw);
});

it.each([
  {
    styling: 'css',
    mocking: 'local',
    sheets: true,
    stylex: false,
    setup: [
      'import \'./setupI18n\';',
      '',
    ],
    prepare: '"prepare": "nuxt prepare"',
  },
  {
    styling: 'stylex',
    mocking: 'msw',
    sheets: false,
    stylex: true,
    setup: [
      'import \'./setupI18n\';',
      'import \'./setupMsw\';',
      '',
    ],
    prepare: '"prepare": "nuxt prepare && msw init"',
  },
])('builds the nuxt tree with its configs and setup under $styling and $mocking', async ({
  styling,
  mocking,
  sheets,
  stylex,
  setup,
  prepare,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'nuxt');
  const plan = plannedOf(questions, catalog, {
    target: 'nuxt',
    styling,
    mocking,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'nuxt.config.ts',
    'vitest.config.ts',
    '__mocks__/setupTests.ts',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const nuxtConfig = contentOf(tree, 'nuxt.config.ts');
  const stylexHead = nuxtConfig?.includes('virtual:stylex:runtime');
  const vitestConfig = contentOf(tree, 'vitest.config.ts');
  const setupTests = contentOf(tree, '__mocks__/setupTests.ts');
  const linted = paths.includes('stylelint.config.js');
  const eslintConfig = contentOf(tree, 'eslint.config.ts');
  const gitignore = contentOf(tree, '.gitignore');
  const packageJson = contentOf(tree, 'package.json');
  const nuxtIgnores = [
    '*.tsbuildinfo',
    '.output',
    '.data',
    '.nuxt',
    '.nitro',
    '.cache',
    'dist',
    '',
  ].join('\n');

  expect(nuxtConfig).toContain('title: \'demo-app\'');
  expect(stylexHead).toBe(stylex);
  expect(vitestConfig).toContain('environment: \'nuxt\'');
  expect(setupTests).toBe(setup.join('\n'));
  expect(linted).toBe(sheets);
  expect(eslintConfig).toContain('framework: \'nuxt\'');
  expect(gitignore).toContain(nuxtIgnores);
  expect(packageJson).toContain(prepare);
});

it.each([
  {
    styling: 'css',
    mocking: 'local',
    sheets: true,
    stylex: false,
    setup: [
      'import \'./setupRouter\';',
      '',
    ],
    prepare: '"prepare": "node --run paraglide && svelte-kit sync"',
  },
  {
    styling: 'stylex',
    mocking: 'msw',
    sheets: false,
    stylex: true,
    setup: [
      'import \'./setupRouter\';',
      'import \'./setupMsw\';',
      '',
    ],
    prepare: '"prepare": "node --run paraglide && svelte-kit sync && msw init"',
  },
])('builds the sveltekit tree with its configs and setup under $styling and $mocking', async ({
  styling,
  mocking,
  sheets,
  stylex,
  setup,
  prepare,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'sveltekit');
  const plan = plannedOf(questions, catalog, {
    target: 'sveltekit',
    styling,
    mocking,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'vite.config.ts',
    'vitest.config.ts',
    '__mocks__/setupTests.ts',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const viteConfig = contentOf(tree, 'vite.config.ts');
  const stylexPlugin = viteConfig?.includes('stylex({');
  const vitestConfig = contentOf(tree, 'vitest.config.ts');
  const setupTests = contentOf(tree, '__mocks__/setupTests.ts');
  const linted = paths.includes('stylelint.config.js');
  const eslintConfig = contentOf(tree, 'eslint.config.ts');
  const gitignore = contentOf(tree, '.gitignore');
  const packageJson = contentOf(tree, 'package.json');
  const record = contentOf(tree, 'src/config/linteljs.ts');
  const svelteIgnores = [
    '*.tsbuildinfo',
    '.output',
    '.vercel',
    '.netlify',
    '.wrangler',
    '/.svelte-kit',
    '/build',
    '!.env.test',
    'vite.config.js.timestamp-*',
    'vite.config.ts.timestamp-*',
    '',
  ].join('\n');

  expect(viteConfig).toContain('paraglideVitePlugin({');
  expect(stylexPlugin).toBe(stylex);
  expect(vitestConfig).toContain('resolve: { conditions: [\'browser\'] }');
  expect(setupTests).toBe(setup.join('\n'));
  expect(linted).toBe(sheets);
  expect(eslintConfig).toContain('framework: \'sveltekit\'');
  expect(record).toContain('name: \'svelte\',');
  expect(gitignore).toContain(svelteIgnores);
  expect(packageJson).toContain(prepare);
});

it.each([
  [
    'css',
    'local',
    'server: { port: 3000 },',
  ],
  [
    'stylex',
    'local',
    'server: { port: 3000 },',
  ],
  [
    'tailwind',
    'local',
    'server: { port: 3000 },',
  ],
  [
    'css',
    'msw',
    'server: { port: 3000, fs: { allow: [\'__mocks__\'] } },',
  ],
  [
    'stylex',
    'msw',
    'server: { port: 3000, fs: { allow: [\'__mocks__\'] } },',
  ],
  [
    'tailwind',
    'msw',
    'server: { port: 3000, fs: { allow: [\'__mocks__\'] } },',
  ],
])('serves the mocks in sveltekit dev only with msw: %s, %s', async (styling, mocking, server) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'sveltekit');
  const plan = plannedOf(questions, catalog, {
    target: 'sveltekit',
    styling,
    mocking,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const viteConfig = contentOf(tree, 'vite.config.ts');

  expect(viteConfig).toContain(server);
});

it.each([
  {
    hostedFramework: 'none',
    styling: 'css',
    mocking: 'local',
    integration: 'export default defineConfig({\n  adapter: node({ mode: \'standalone\' }),\n});',
    vitestShape: 'export default factoryConfig;',
    setup: 'export {};\n',
    sheets: true,
    islands: 'framework: \'astro\',',
    prepare: '"prepare": "astro sync"',
    lintCss: String.raw`stylelint \"src/**/*.css\" --allow-empty-input`,
  },
  {
    hostedFramework: 'react',
    styling: 'tailwind',
    mocking: 'msw',
    integration: [
      'integrations: [react({ compiler: process.env.VITEST === undefined })],',
      '  // `@astrojs/tailwind` is for Tailwind 3.',
      '  vite: { plugins: [tailwindcss()] },',
    ].join('\n'),
    vitestShape: 'export default factoryConfig;',
    setup: 'import \'./setupMsw\';\n',
    sheets: true,
    islands: 'islands: [\'react\'],',
    prepare: '"prepare": "astro sync && msw init"',
    lintCss: String.raw`stylelint \"src/**/*.css\" --allow-empty-input`,
  },
  {
    hostedFramework: 'solid',
    styling: 'stylex',
    mocking: 'local',
    integration: 'integrations: [solid()],\n  // StyleX ships no Astro integration.\n  vite: { plugins: [stylex({',
    vitestShape: 'server: { deps: { inline: [/solid-js/] } },',
    setup: 'export {};\n',
    sheets: false,
    islands: 'islands: [\'solid\'],',
    prepare: '"prepare": "astro sync"',
    lintCss: undefined,
  },
  {
    hostedFramework: 'vue',
    styling: 'css',
    mocking: 'local',
    integration: 'integrations: [vue()],',
    vitestShape: 'export default factoryConfig;',
    setup: 'export {};\n',
    sheets: true,
    islands: 'islands: [\'vue\'],',
    prepare: '"prepare": "astro sync"',
    lintCss: String.raw`stylelint \"src/**/*.{css,vue}\" --allow-empty-input`,
  },
])('builds the astro tree with its configs and setup under $hostedFramework, $styling and $mocking', async ({
  hostedFramework,
  styling,
  mocking,
  integration,
  vitestShape,
  setup,
  sheets,
  islands,
  prepare,
  lintCss,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'astro');
  const plan = plannedOf(questions, catalog, {
    target: 'astro',
    hostedFramework,
    styling,
    mocking,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'astro.config.mjs',
    'vitest.config.ts',
    '__mocks__/setupTests.ts',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const astroConfig = contentOf(tree, 'astro.config.mjs');
  const vitestConfig = contentOf(tree, 'vitest.config.ts');
  const setupTests = contentOf(tree, '__mocks__/setupTests.ts');
  const linted = paths.includes('stylelint.config.js');
  const eslintConfig = contentOf(tree, 'eslint.config.ts');
  const gitignore = contentOf(tree, '.gitignore');
  const packageJson = contentOf(tree, 'package.json');
  const lintCssScript = packageJson
    ?.match(/"lint:css": "(.*)",?$/mu)
    ?.at(1);

  expect(astroConfig).toContain(integration);
  expect(vitestConfig).toContain('getViteConfig({');
  expect(vitestConfig).toContain(vitestShape);
  expect(setupTests).toBe(setup);
  expect(linted).toBe(sheets);
  expect(eslintConfig).toContain('framework: \'astro\',');
  expect(eslintConfig).toContain(islands);
  expect(eslintConfig).toContain('\'.astro/**\'');
  expect(gitignore).toContain('dist/\n.astro/\n');
  expect(packageJson).toContain(prepare);
  expect(lintCssScript).toBe(lintCss);
});

it.each([
  {
    hostedFramework: 'react',
    form: 'react-hook-form',
    barrel: true,
  },
  {
    hostedFramework: 'vue',
    form: 'tanstack-form',
    barrel: false,
  },
])('adds the astro @ui alias only with the island barrel, under $hostedFramework and $form', async ({
  hostedFramework,
  form,
  barrel,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'astro');
  const plan = plannedOf(questions, catalog, {
    target: 'astro',
    hostedFramework,
    form,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const placed = tree.writes
    .some(({ path }) => {
      return path === 'src/components/ui/index.ts';
    });
  const aliased = contentOf(tree, 'tsconfig.json')
    ?.includes('"@ui":');

  expect(placed).toBe(barrel);
  expect(aliased).toBe(barrel);
});

it.each([
  {
    hostedFramework: 'none',
    styling: 'css',
    surfaces: ['popup'],
    pages: ['surface:popup'],
    panelInput: false,
    configExcluded: false,
    popupPage: true,
    sheets: true,
    islands: undefined,
    html: true,
    lintCss: String.raw`stylelint \"src/**/*.css\" --allow-empty-input`,
  },
  {
    hostedFramework: 'react',
    styling: 'tailwind',
    surfaces: ['popup', 'devtools-panel'],
    pages: [
      'surface:devtools',
      'surface:panel',
      'surface:popup',
    ],
    panelInput: true,
    configExcluded: false,
    popupPage: true,
    sheets: true,
    islands: 'react',
    html: true,
    lintCss: String.raw`stylelint \"src/**/*.css\" --allow-empty-input`,
  },
  {
    hostedFramework: 'svelte',
    styling: 'stylex',
    surfaces: ['background'],
    pages: ['surface:background'],
    panelInput: false,
    configExcluded: true,
    popupPage: false,
    sheets: false,
    islands: 'svelte',
    html: false,
    lintCss: undefined,
  },
])('builds the vite-crx tree with its configs and popup page under $hostedFramework, $styling and $surfaces', async ({
  hostedFramework,
  styling,
  surfaces,
  pages,
  panelInput,
  configExcluded,
  popupPage,
  sheets,
  islands,
  html,
  lintCss,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-crx');
  const plan = plannedOf(questions, catalog, {
    target: 'vite-crx',
    hostedFramework,
    styling,
    surfaces,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'vite.config.ts',
    'vitest.config.ts',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const viteConfig = contentOf(tree, 'vite.config.ts');
  const vitestConfig = contentOf(tree, 'vitest.config.ts');
  const eslintConfig = contentOf(tree, 'eslint.config.ts');
  const gitignore = contentOf(tree, '.gitignore');
  const packageJson = contentOf(tree, 'package.json');
  const hasPanelInput = viteConfig?.includes('input: { panel: \'panel.html\' }');
  const hasConfigExclude = vitestConfig?.includes('\'src/config/linteljs.ts\',');
  const hasPopupPage = paths.includes('index.html');
  const linted = paths.includes('stylelint.config.js');
  const island = eslintConfig
    ?.match(/islands: \['(.*)'\]/u)
    ?.at(1);
  const record = contentOf(tree, 'src/config/linteljs.ts');
  const hasStackRow = record?.includes(`name: '${String(islands)}'`);
  const hasHtml = eslintConfig?.includes('html: true');
  const lintCssScript = packageJson
    ?.match(/"lint:css": "(.*)",?$/mu)
    ?.at(1);
  const surfacePages = tree.projects
    .flatMap(({ shares }) => {
      return shares;
    })
    .flatMap(({ share }) => {
      const sharePages = stringRecordOf(share, 'pages');

      return Object.keys(sharePages);
    })
    .toSorted((left, right) => {
      return left.localeCompare(right);
    });

  expect(viteConfig).toContain('crx({ manifest }),');
  expect(hasPanelInput).toBe(panelInput);
  expect(vitestConfig).toContain('\'src/panel/main.ts\',');
  expect(hasConfigExclude).toBe(configExcluded);
  expect(hasPopupPage).toBe(popupPage);
  expect(linted).toBe(sheets);
  expect(eslintConfig).toContain('framework: \'vite-crx\',');
  expect(island).toBe(islands);
  expect(hasStackRow).toBe(islands !== undefined);
  expect(hasHtml).toBe(html);
  expect(gitignore).toContain('dist\ndist-ssr\n*.local\n');
  expect(packageJson).toContain('"preview": "vite preview"');
  expect(lintCssScript).toBe(lintCss);
  expect(surfacePages).toEqual(pages);
});

const SVELTE_CHECK = 'svelte-check --tsconfig ./tsconfig.json --fail-on-warnings';

it.each([
  [
    'vite-crx',
    'none',
    'tsc --noEmit',
    undefined,
  ],
  [
    'vite-crx',
    'react',
    'tsc --noEmit',
    undefined,
  ],
  [
    'vite-crx',
    'solid',
    'tsc --noEmit',
    undefined,
  ],
  [
    'vite-crx',
    'svelte',
    SVELTE_CHECK,
    '**/*.svelte',
  ],
  [
    'vite-crx',
    'vue',
    'vue-tsc --noEmit',
    '**/*.vue',
  ],
  [
    'astro',
    'none',
    'astro sync && astro check',
    undefined,
  ],
  [
    'astro',
    'react',
    'astro sync && astro check',
    undefined,
  ],
  [
    'astro',
    'solid',
    'astro sync && astro check',
    undefined,
  ],
  [
    'astro',
    'svelte',
    `astro sync && ${SVELTE_CHECK} && astro check`,
    '**/*.svelte',
  ],
  [
    'astro',
    'vue',
    'astro sync && vue-tsc --noEmit && astro check',
    '**/*.vue',
  ],
])('typechecks the components %s hosts from %s', async (target, hostedFramework, typecheck, glob) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const plan = plannedOf(questions, catalog, { target, hostedFramework }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const packageJson = contentOf(tree, 'package.json');
  const tsconfig = contentOf(tree, 'tsconfig.json');
  const included = tsconfig
    ?.match(/"(\*\*\/\*\.(?:svelte|vue))"/u)
    ?.at(1);

  expect(packageJson).toContain(`"typecheck": "${typecheck}"`);
  expect(included).toBe(glob);
});

it('lets svelte-check pass an extension that has no component yet', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-crx');
  const plan = plannedOf(questions, catalog, {
    target: 'vite-crx',
    hostedFramework: 'svelte',
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const tsconfig = contentOf(tree, 'tsconfig.json');

  expect(tsconfig).toContain('"references": []');
});

const CRX_ICONS = {
  16: 'icons/icon-16.png',
  32: 'icons/icon-32.png',
  48: 'icons/icon-48.png',
  128: 'icons/icon-128.png',
};

const CRX_FIREFOX = {
  browser_specific_settings: {
    gecko: {
      id: 'demo-app@example.com',
      strict_min_version: '140.0',
    },
  },
};

const CRX_ACTION = {
  action: {
    default_popup: 'index.html',
    default_icon: CRX_ICONS,
  },
};

const crxManifestOf = (pieces: object): string => {
  const manifest = {
    manifest_version: 3,
    name: 'demo-app',
    version: '0.1.0',
    description: 'demo-app, a browser extension.',
    ...pieces,
    permissions: [],
    host_permissions: [],
  };

  return `${JSON.stringify(manifest, null, 2)}\n`;
};

it.each([
  {
    browser: 'chrome',
    browsers: [],
    surfaces: ['popup'],
    manifests: { 'manifest.json': crxManifestOf({ icons: CRX_ICONS, ...CRX_ACTION }) },
  },
  {
    browser: 'firefox',
    browsers: [],
    surfaces: ['background', 'devtools-panel'],
    manifests: {
      'manifest.json': crxManifestOf({
        ...CRX_FIREFOX,
        icons: CRX_ICONS,
        background: { scripts: ['src/background/background.ts'] },
        devtools_page: 'devtools.html',
      }),
    },
  },
  {
    browser: 'chrome',
    browsers: ['chrome', 'firefox'],
    surfaces: [
      'popup',
      'background',
      'devtools-panel',
    ],
    manifests: {
      'manifest.json': crxManifestOf({
        icons: CRX_ICONS,
        ...CRX_ACTION,
        background: {
          service_worker: 'src/background/background.ts',
          type: 'module',
        },
        devtools_page: 'devtools.html',
      }),
      'manifest.firefox.json': crxManifestOf({
        ...CRX_FIREFOX,
        icons: CRX_ICONS,
        ...CRX_ACTION,
        background: { scripts: ['src/background/background.ts'] },
        devtools_page: 'devtools.html',
      }),
    },
  },
])('writes a vite-crx manifest per browser for $browser, $browsers and $surfaces', async ({
  browser,
  browsers,
  surfaces,
  manifests,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-crx');
  const plan = plannedOf(questions, catalog, {
    target: 'vite-crx',
    browser,
    browsers,
    surfaces,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const written = tree.writes
    .filter(({ path }) => {
      return path.startsWith('manifest.');
    })
    .map(({ path, content }) => {
      const entry: [string, string] = [path, textOf(content)];

      return entry;
    });
  const writtenManifests = Object.fromEntries(written);

  expect(writtenManifests).toEqual(manifests);
});

it('allows the builds the angular-cli shell carries in its pnpm-workspace.yaml', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'angular-cli');
  const plan = plannedOf(questions, catalog, { target: 'angular-cli' }, 'demo-app');
  const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const workspace = contentOf(tree, 'pnpm-workspace.yaml');
  const allowBuilds = workspace
    ?.split('\n\n')
    .find((block) => {
      return block.startsWith('allowBuilds:');
    });
  const expected = [
    'allowBuilds:',
    '  \'@parcel/watcher\': true',
    '  \'@swc/core\': true',
    '  \'esbuild\': true',
    '  \'fsevents\': true',
    '  \'lmdb\': true',
    '  \'msgpackr-extract\': true',
    '  \'sharp\': true',
    '  \'unrs-resolver\': true',
  ].join('\n');

  expect(allowBuilds).toBe(expected);
});

it('allows the builds the common share carries in a shell that names none', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'typescript');
  const plan = plannedOf(questions, catalog, { target: 'typescript' }, 'demo-app');
  const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const workspace = contentOf(tree, 'pnpm-workspace.yaml');
  const allowBuilds = workspace
    ?.split('\n\n')
    .find((block) => {
      return block.startsWith('allowBuilds:');
    });
  const expected = [
    'allowBuilds:',
    '  \'@swc/core\': true',
    '  \'fsevents\': true',
    '  \'sharp\': true',
    '  \'unrs-resolver\': true',
  ].join('\n');

  expect(allowBuilds).toBe(expected);
});

it('places the project folder in every tree, its suites and what the tarball leaves out kept out', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');
  const plan = plannedOf(questions, catalog, { target: 'vite-react' }, 'demo-app');
  const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const projectRoot = join(TEMPLATES_ROOT, 'project');
  const projectPaths = tree.writes
    .filter(({ source }) => {
      return source.startsWith(projectRoot);
    })
    .map(({ path }) => {
      return path;
    });
  const keptOut = /\.test\.tsx?$|node_modules\/|\.claude-plugin\/types\/|tsconfig[.\w]*\.json$/u;
  const leftOut = projectPaths
    .filter((path) => {
      return keptOut.test(path);
    });

  expect(projectPaths).toEqual(expect.arrayContaining([
    'commitlint.config.js',
    'plugins/linteljs/hooks/hooks.json',
    'scripts/checkBannedPatterns.ts',
  ]));

  expect(leftOut).toEqual([]);
});

const typeSafetyTreeOf = async (typeSafety: string): Promise<Tree> => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');
  const plan = plannedOf(questions, catalog, {
    target: 'vite-react',
    typeSafety,
  }, 'demo-app');

  return await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
};

describe('the type safety answer', () => {
  const typesPath = 'apps/demo-app/src/typings/customTypes.d.ts';

  it('ships the custom types with relaxed', async () => {
    const tree = await typeSafetyTreeOf('relaxed');
    const customTypes = contentOf(tree, typesPath);

    expect(customTypes).toContain('namespace CustomTypes');
  });

  it('leaves the editor config beside the custom types out', async () => {
    const tree = await typeSafetyTreeOf('relaxed');
    const typings = tree.writes
      .map(({ path }) => {
        return path;
      })
      .filter((path) => {
        return path.includes('src/typings/');
      });

    expect(typings).toEqual([typesPath]);
  });

  it('ships no custom types with strict', async () => {
    const tree = await typeSafetyTreeOf('strict');
    const typings = tree.writes
      .filter(({ path }) => {
        return path.endsWith('customTypes.d.ts');
      });

    expect(typings).toEqual([]);
  });

  it.each(['strict', 'relaxed'])('sets the checker to the %s floor', async (typeSafety) => {
    const tree = await typeSafetyTreeOf(typeSafety);
    const checker = contentOf(tree, 'scripts/checkBannedPatterns.ts');

    expect(checker).toContain(`const TYPE_SAFETY: TypeSafety = '${typeSafety}';`);
  });

  it.each(['strict', 'relaxed'])('ships the project plugins with %s', async (typeSafety) => {
    const tree = await typeSafetyTreeOf(typeSafety);
    const hooks = contentOf(tree, 'plugins/linteljs/hooks/hooks.json');

    expect(hooks).toBeDefined();
  });
});

const configTreeOf = async (): Promise<[Tree, string]> => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');
  const raw: RawAnswers = {
    directory: 'demo-app',
    projects: [
      {
        answered: { target: 'vite-react' },
      },
    ],
    host: HOST,
    install: true,
  };
  const plan = planResolve(raw, questions, () => {
    return catalog;
  });
  const record = configRecord(plan, () => {
    return shellOffersOf(questions, catalog);
  });
  const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, record);
  const recorded: [Tree, string] = [tree, record];

  return recorded;
};

it('records the plan\'s config at the root, not in the project dir', async () => {
  const [tree, record] = await configTreeOf();
  const content = contentOf(tree, 'linteljs.config.json');
  const inProject = contentOf(tree, 'apps/demo-app/linteljs.config.json');

  expect(content).toBe(record);
  expect(inProject).toBeUndefined();
});

describe('the files an agent reads', () => {
  const agentTreeOf = async (target: string, answers: Answered): Promise<Tree> => {
    const questions = await manifestReader();
    const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
    const answered: Answered = {
      target,
      ...answers,
    };
    const plan = plannedOf(questions, catalog, answered, 'demo-app');

    return await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  };

  const agentPathsOf = ({ writes }: Tree): string[] => {
    return writes
      .map(({ path }) => {
        return path;
      })
      .filter((path) => {
        return path.includes('/references/') || path.endsWith('AGENTS.md') || path.endsWith('CLAUDE.md');
      });
  };

  const pluginPathsOf = ({ writes }: Tree): string[] => {
    return writes
      .map(({ path }) => {
        return path;
      })
      .filter((path) => {
        return path.startsWith('plugins/');
      });
  };

  const REFERENCES = 'plugins/linteljs/skills/linteljs/references';

  it('sit at the root, with the project\'s facts in its dir', async () => {
    const tree = await agentTreeOf('nuxt', {
      agents: ['claude-code'],
    });
    const paths = agentPathsOf(tree);
    const root = contentOf(tree, 'AGENTS.md');
    const own = contentOf(tree, 'apps/demo-app/AGENTS.md');

    expect(paths).toStrictEqual([
      `${REFERENCES}/type-standards.md`,
      `${REFERENCES}/repo-structure.nuxt.md`,
      `${REFERENCES}/testing.nuxt.md`,
      `${REFERENCES}/vue-reactivity.md`,
      'AGENTS.md',
      'apps/demo-app/AGENTS.md',
      'CLAUDE.md',
      'apps/demo-app/CLAUDE.md',
    ]);

    expect(root).toContain('- Run `pnpm check` at the repository root before');
    expect(root).toContain('- Run `pnpm lint:fix`,');
    expect(root).toContain('- `apps/demo-app` - app, nuxt');
    expect(own).toContain('- `pnpm check` run here checks this project alone');
  });

  it('are left out with no agent', async () => {
    const tree = await agentTreeOf('vite-react', { agents: [] });
    const paths = agentPathsOf(tree);
    const plugin = pluginPathsOf(tree);

    expect(paths).toStrictEqual([]);
    expect(plugin).toStrictEqual([]);
  });

  it.each([
    [['codex'], true],
    [[], false],
  ])('are named on the About page with %s: %s', async (agents, isNamed) => {
    const tree = await agentTreeOf('vite-react', { agents });
    const standard = contentOf(tree, 'apps/demo-app/src/config/standard.ts');

    expect(standard).toContain("path: 'eslint.config.ts'");
    expect(standard?.includes('plugins/linteljs')).toBe(isNamed);
  });

  it('come with the plugin files of the one agent', async () => {
    const tree = await agentTreeOf('vite-react', {
      agents: ['antigravity'],
    });
    const plugin = pluginPathsOf(tree)
      .filter((path) => {
        return !path.startsWith(REFERENCES);
      });

    expect(plugin).toStrictEqual(['plugins/linteljs/skills/linteljs/SKILL.md']);
  });
});

it('writes the tooling and workspace files at the root, the src and lint-staged in the project\'s dir', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');
  const plan = plannedOf(questions, catalog, {
    target: 'vite-react',
  }, 'demo-app');
  const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });
  const projectPaths = paths
    .filter((path) => {
      return path.startsWith('apps/demo-app/');
    });
  const misplaced = projectPaths
    .filter((path) => {
      return /^apps\/demo-app\/(?:\.husky|scripts|plugins|commitlint|pnpm-workspace)/u.test(path);
    });
  const collisions = pathCollisionCheck(tree);
  const rootLintStaged = contentOf(tree, 'lint-staged.config.js');
  const projectLintStaged = contentOf(tree, 'apps/demo-app/lint-staged.config.js');
  const rootGitignore = contentOf(tree, '.gitignore');
  const gitattributes = contentOf(tree, '.gitattributes');
  const preCommit = contentOf(tree, '.husky/pre-commit');
  const commitMsg = contentOf(tree, '.husky/commit-msg');
  const pnpmWorkspace = contentOf(tree, 'pnpm-workspace.yaml');

  expect(plan.projects[0].dir).toBe('apps/demo-app');

  expect(paths).toEqual(expect.arrayContaining([
    '.husky/commit-msg',
    'commitlint.config.js',
    'scripts/checkBannedPatterns.ts',
    'plugins/linteljs/hooks/hooks.json',
    'apps/demo-app/package.json',
    'apps/demo-app/eslint.config.ts',
    'apps/demo-app/.gitignore',
    'apps/demo-app/tsconfig.json',
  ]));

  expect(misplaced).toEqual([]);
  expect(collisions).toEqual([]);
  expect(gitattributes).toBe('* text=auto eol=lf\n');
  expect(preCommit).toBe('lint-staged\n');
  expect(commitMsg).toBe('commitlint --edit "$1"\n');
  expect(rootLintStaged).not.toContain('stylelint');
  expect(projectLintStaged).toContain('node ../../scripts/checkBannedPatterns.ts');
  expect(projectLintStaged).toContain('stylelint --fix');
  expect(pnpmWorkspace).toMatch(/^packages:\n {2}- 'apps\/\*'\n {2}- 'packages\/\*'\n/u);
  expect(rootGitignore).toMatch(/^node_modules\/\n/u);
});

it('has an Angular project\'s typecheck read its templates', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'angular-cli');
  const plan = plannedOf(questions, catalog, { target: 'angular-cli' }, 'demo-app');
  const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const packageJson = contentOf(tree, 'apps/demo-app/package.json');

  expect(packageJson).toContain('"typecheck": "ngc -p tsconfig.json --noEmit"');
  expect(packageJson).toContain('"@angular/compiler-cli"');
});

it.each([
  ['astro', '*.{ts,tsx,mts,cts,vue,svelte,astro}'],
  ['angular-cli', '*.{ts,tsx,mts,cts,vue,svelte,html}'],
  ['vite-react', '*.{ts,tsx,mts,cts,vue,svelte}'],
])('has the %s project check %s on commit', async (target, glob) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const plan = plannedOf(questions, catalog, { target }, 'demo-app');
  const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const config = contentOf(tree, 'apps/demo-app/lint-staged.config.js');

  expect(config).toContain(`'${glob}': (stagedFiles) => {`);
  expect(config).toContain("'*.{css,scss,vue,svelte}': ['stylelint --fix'],");
});

it('writes the root\'s package.json and lint config from its share, the hooks off the project', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');
  const plan = plannedOf(questions, catalog, {
    target: 'vite-react',
  }, 'demo-app');
  const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const rootPackage = contentOf(tree, 'package.json');
  const projectPackage = contentOf(tree, 'apps/demo-app/package.json');
  const rootEslint = contentOf(tree, 'eslint.config.ts');
  const rootTsconfig = contentOf(tree, 'tsconfig.json');

  expect(rootPackage).toContain('"name": "demo-app-workspace"');
  expect(rootPackage).toContain('"prepare": "husky"');
  expect(rootPackage).toMatch(/"devDependencies": \{[^}]*"eslint": [^}]*"husky": [^}]*\}/u);
  expect(projectPackage).not.toContain('"husky"');
  expect(projectPackage).not.toContain('"prepare"');
  expect(projectPackage).toContain('"lint:types": "node ../../scripts/checkBannedPatterns.ts src"');
  expect(rootEslint).toContain('\'apps/**\',\n    \'packages/**\',\n');
  expect(rootTsconfig).toContain('"apps",\n    "packages"\n');
});

const MANAGER_FILES = [
  'pnpm-workspace.yaml',
  '.yarnrc.yml',
  'bunfig.toml',
];

const LAYOUTS = ['monorepo', 'single'];

const managerTreeOf = async (
  packageManager: Host['packageManager'],
  target: string,
  layout = 'monorepo',
): Promise<Tree> => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const host: Host = {
    packageManager,
    packageManagerVersion: '4.12.0',
    nodeVersion: '26.0.0',
  };
  const plan = plannedOf(questions, catalog, {
    target,
    layout,
  }, 'demo-app', host);

  return await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
};

const managerPathsOf = (tree: Tree): string[] => {
  return tree.writes
    .map(({ path }) => {
      return path;
    })
    .filter((path) => {
      return MANAGER_FILES
        .some((file) => {
          return path.endsWith(file);
        });
    });
};

const MANAGER_CASES: [Host['packageManager'], string[]][] = [
  ['pnpm', ['pnpm-workspace.yaml']],
  ['yarn', ['.yarnrc.yml']],
  ['bun', ['bunfig.toml']],
  ['npm', []],
];

describe.each(LAYOUTS)('the manager files of a %s', (layout) => {
  it.each(MANAGER_CASES)('are the %s ones alone, at the root', async (manager, files) => {
    const tree = await managerTreeOf(manager, 'vite-react', layout);
    const paths = managerPathsOf(tree);

    expect(paths).toEqual(files);
  });
});

it('runs the project\'s check through the manager it is handed', async () => {
  const tree = await managerTreeOf('npm', 'vite-react');
  const packageJson = contentOf(tree, 'apps/demo-app/package.json');

  expect(packageJson).toMatch(/"check": "npm run lint && npm run /u);
});

it.each([
  'angular-cli',
  'astro',
  'next',
  'nuxt',
  'sveltekit',
  'typescript',
  'vite-crx',
  'vite-react',
  'vite-solid',
  'vite-vue',
])('names in a %s project the vite that vitest peers on, which yarn does not install', async (target) => {
  const tree = await managerTreeOf('yarn', target);
  const own = ownTreeOf(tree);
  const packageJson = contentOf(own, 'package.json');

  expect(packageJson).toContain(`"vitest": "${String(VERSIONS['vitest'])}"`);
  expect(packageJson).toContain(`"vite": "${String(VERSIONS['vite'])}"`);
});

it('extends at the root the packages the root and the project install, behind the age gate', async () => {
  const tree = await managerTreeOf('yarn', 'nuxt');
  const yarnrc = contentOf(tree, '.yarnrc.yml');

  expect(yarnrc).toContain('npmMinimalAgeGate: 2880\n');
  expect(yarnrc).toContain('  "@commitlint/cli@*":\n');
  expect(yarnrc).toContain('  "nuxt@*":\n');
});

const YARN_IGNORES = [
  '.pnp.*',
  '.yarn/*',
  '!.yarn/patches',
  '!.yarn/plugins',
  '!.yarn/releases',
  '!.yarn/sdks',
  '!.yarn/versions',
];

it('keeps yarn\'s state out of git, not its releases', async () => {
  const yarn = await managerTreeOf('yarn', 'vite-react');
  const npm = await managerTreeOf('npm', 'vite-react');
  const yarnLines = contentOf(yarn, '.gitignore')?.split('\n');
  const npmIgnores = contentOf(npm, '.gitignore');
  const states = yarnLines
    ?.filter((line) => {
      return line.includes('.yarn/') || line.startsWith('.pnp');
    });

  expect(yarnLines?.[0]).toBe('node_modules/');
  expect(states).toEqual(YARN_IGNORES);
  expect(npmIgnores).not.toContain('.yarn/');
});

it('excludes the project\'s early releases in a bun root\'s release age', async () => {
  const tree = await managerTreeOf('bun', 'nuxt');
  const bunfig = contentOf(tree, 'bunfig.toml');

  expect(bunfig).toContain('"@nuxt/test-utils@4.5.0"');
});

const ROOT_CHECKS: [Host['packageManager'], string][] = [
  ['pnpm', 'pnpm lint && pnpm typecheck && pnpm -r --if-present run check'],
  ['npm', 'npm run lint && npm run typecheck && npm run check --workspaces --if-present'],
  ['yarn', 'yarn lint && yarn typecheck && yarn workspaces foreach -At --exclude demo-app-workspace run check'],
  ['bun', 'bun run lint && bun run typecheck && bun run --workspaces --if-present check'],
];

it.each(ROOT_CHECKS)('runs the root\'s check through %s', async (manager, check) => {
  const tree = await managerTreeOf(manager, 'vite-react');
  const rootPackage = contentOf(tree, 'package.json');

  expect(rootPackage).toContain(`"check": "${check}"`);
});

const EXCLUDED = '--exclude demo-app-workspace run';
const LINT_FIX = 'eslint . --fix --concurrency auto';

const ROOT_SCRIPTS: [Host['packageManager'], Record<string, string>][] = [
  ['pnpm', {
    'dev': 'pnpm -r --parallel --no-bail --if-present run dev',
    'build': 'pnpm -r --if-present run build',
    'test': 'pnpm -r --if-present run test',
    'lint:fix': `${LINT_FIX} && pnpm -r --if-present run lint:fix`,
  }],
  ['npm', {
    'dev': 'node scripts/startProjects.ts',
    'build': 'npm run build --workspaces --if-present',
    'test': 'npm run test --workspaces --if-present',
    'lint:fix': `${LINT_FIX} && npm run lint:fix --workspaces --if-present`,
  }],
  ['yarn', {
    'dev': `yarn workspaces foreach -Apiv -j unlimited ${EXCLUDED} dev`,
    'build': `yarn workspaces foreach -At ${EXCLUDED} build`,
    'test': `yarn workspaces foreach -A ${EXCLUDED} test`,
    'lint:fix': `${LINT_FIX} && yarn workspaces foreach -A ${EXCLUDED} lint:fix`,
  }],
  ['bun', {
    'dev': 'bun run --parallel --no-exit-on-error --workspaces --if-present dev',
    'build': 'bun run --workspaces --if-present build',
    'test': 'bun run --workspaces --if-present test',
    'lint:fix': `${LINT_FIX} && bun run --workspaces --if-present lint:fix`,
  }],
];

it.each(ROOT_SCRIPTS)('runs the projects\' scripts from the root through %s', async (manager, scripts) => {
  const tree = await managerTreeOf(manager, 'vite-react');
  const written = rootScriptsIn(tree.writes);
  const picked = pick(written, [
    'dev',
    'build',
    'test',
    'lint:fix',
  ]);

  expect(picked).toEqual(scripts);
});

it.each(ROOT_SCRIPTS)('ships the script that starts every project where %s needs it', async (manager) => {
  const tree = await managerTreeOf(manager, 'vite-react');
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    })
    .filter((path) => {
      return path.includes('startProjects');
    });
  const shipped = manager === 'npm'
    ? ['scripts/startProjects.ts', 'scripts/utils/startProjectsUtils.ts']
    : [];

  expect(paths).toEqual(shipped);
});

const CI_RUNS: [Host['packageManager'], string[]][] = [
  ['pnpm', ['pnpm install --frozen-lockfile', 'pnpm check']],
  ['npm', ['npm ci', 'npm run check']],
  ['yarn', [
    'npm install --global corepack@0.37.0',
    'yarn install --immutable',
    'yarn check',
  ]],
  ['bun', ['bun install --frozen-lockfile', 'bun run check']],
];

describe.each(LAYOUTS)('the CI workflow of a %s', (layout) => {
  it.each(CI_RUNS)('runs on the Node that made the project and gates through %s, once', async (manager, commands) => {
    const tree = await managerTreeOf(manager, 'vite-react', layout);
    const paths = tree.writes
      .map(({ path }) => {
        return path;
      })
      .filter((path) => {
        return path.endsWith('ci.yml');
      });
    const workflow = contentOf(tree, '.github/workflows/ci.yml');
    const runs = workflow
      ?.split('\n')
      .filter((line) => {
        return line.includes('- run: ');
      })
      .map((line) => {
        return line
          .replace('- run: ', '')
          .trim();
      });

    expect(paths).toEqual(['.github/workflows/ci.yml']);
    expect(workflow).toContain('node-version: 26\n');
    expect(workflow).toMatch(/^on:\n {2}push:\n {2}workflow_dispatch:\n$/mu);
    expect(runs).toEqual(commands);
  });
});

// npm runs its workspaces in the order of the globs, so a package builds before the app that reads it.
const WORKSPACE_FIELDS: [Host['packageManager'], string][] = [
  ['npm', '  "workspaces": [\n    "packages/*",\n    "apps/*"\n  ],\n'],
  ['yarn', '  "workspaces": [\n    "apps/*",\n    "packages/*"\n  ],\n'],
];

it.each(WORKSPACE_FIELDS)('lists the workspaces in the root\'s package.json for %s', async (manager, field) => {
  const tree = await managerTreeOf(manager, 'vite-react');
  const rootPackage = contentOf(tree, 'package.json');

  expect(rootPackage).toContain(field);
});

const writtenOf = (tree: Tree, path: string): string => {
  const content = contentOf(tree, path);

  if (content === undefined) {
    throw new Error(`${path} is not written`);
  }

  return content;
};

const shareParsed = (text: string): Share => {
  const share = parsedAs(text, isShare);

  if (share === null) {
    throw new Error(`not a JSON object: ${text}`);
  }

  return share;
};

it.each([
  'vite-react',
  'next',
  'vite-vue',
  'nuxt',
  'sveltekit',
  'vite-solid',
  'angular-cli',
  'astro',
  'expo',
])('lints a %s project that fetches with TanStack Query under its rules', async (target) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const plan = plannedOf(questions, catalog, {
    target,
    data: 'tanstack-query',
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const packageJson = shareParsed(writtenOf(tree, 'package.json'));
  const devDependencies = stringRecordOf(packageJson, 'devDependencies');
  const eslintConfig = writtenOf(tree, 'eslint.config.ts');

  expect(devDependencies).toHaveProperty(['@tanstack/eslint-plugin-query']);
  expect(eslintConfig).toContain('data: \'tanstack-query\'');
});

it.each(['fetch', 'tanstack-query'])('aliases in the nuxt config what tsconfig.json paths, with data from %s', async (
  data,
) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'nuxt');
  const plan = plannedOf(questions, catalog, {
    target: 'nuxt',
    data,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const tsconfig = shareParsed(writtenOf(tree, 'tsconfig.json'));
  const compilerOptions = shareOf(tsconfig, 'compilerOptions');
  const paths = shareOf(compilerOptions, 'paths');
  const expected = Object.keys(paths)
    .map((pattern) => {
      const [directory] = stringsOf(paths, pattern);

      return `${pattern} ${String(directory)}`;
    });
  const nuxtConfig = writtenOf(tree, 'nuxt.config.ts');
  const aliasMatches = nuxtConfig.matchAll(/'(@[^']+\/\*)': join\(import\.meta\.dirname, '([^']+)'\)/gu);
  const aliased = [...aliasMatches]
    .map(([
      ,
      pattern,
      directory,
    ]) => {
      return `${String(pattern)} ./${String(directory)}`;
    });
  const hasComposables = aliased.includes('@composables/* ./src/lib/composables/*');

  expect(aliased).toStrictEqual(expected);
  expect(hasComposables).toBe(data === 'tanstack-query');
});

it.each(['vite-vue', 'nuxt'])('builds the %s tree with zod and playwright, no check finding', async (
  target,
) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const plan = plannedOf(questions, catalog, {
    target,
    libraries: ['zod'],
    e2e: 'playwright',
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const packageJson = shareParsed(writtenOf(tree, 'package.json'));
  const dependencies = stringRecordOf(packageJson, 'dependencies');
  const devDependencies = stringRecordOf(packageJson, 'devDependencies');
  const eslintConfig = writtenOf(tree, 'eslint.config.ts');
  const service = writtenOf(tree, 'src/lib/services/contact-form/contactFormService.ts');
  const findings = checksRun(built);

  expect(dependencies).toHaveProperty('zod');
  expect(dependencies).not.toHaveProperty('es-toolkit');
  expect(devDependencies).toHaveProperty('eslint-plugin-playwright');
  expect(eslintConfig).toContain('e2e: \'playwright\'');
  expect(service).toContain('import { z } from \'zod\';');
  expect(findings).toEqual([]);
});

it.each([
  [
    'vite-react',
    {},
    'preview',
    4173,
    'button',
  ],
  [
    'vite-react',
    { router: 'react-router' },
    'preview',
    4173,
    'link',
  ],
  [
    'vite-react',
    { router: 'react-router-framework' },
    'preview',
    3000,
    'link',
  ],
  [
    'next',
    {},
    'start',
    3000,
    'link',
  ],
  [
    'vite-vue',
    {},
    'preview',
    4173,
    'link',
  ],
  [
    'nuxt',
    {},
    'preview',
    3000,
    'link',
  ],
  [
    'sveltekit',
    {},
    'preview',
    4173,
    'link',
  ],
  [
    'vite-solid',
    {},
    'preview',
    4173,
    'button',
  ],
  [
    'angular-cli',
    {},
    'preview',
    4173,
    'link',
  ],
  [
    'astro',
    {},
    'preview',
    4321,
    'link',
  ],
])('ships a Playwright suite on %s with %o, served by %s on %i', async (target, answers, script, port, navigation) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const plan = plannedOf(questions, catalog, {
    target,
    e2e: 'playwright',
    ...answers,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const packageJson = shareParsed(writtenOf(tree, 'package.json'));
  const scripts = stringRecordOf(packageJson, 'scripts');
  const devDependencies = stringRecordOf(packageJson, 'devDependencies');
  const config = writtenOf(tree, 'playwright.config.ts');
  const spec = writtenOf(tree, 'e2e/home.e2e.ts');
  const gitignore = writtenOf(tree, '.gitignore');
  const findings = checksRun(built);

  expect(scripts).toMatchObject({ e2e: 'playwright test' });
  expect(scripts).toHaveProperty(script);
  expect(scripts['check']).not.toContain('e2e');
  expect(devDependencies).toHaveProperty('@playwright/test');
  expect(config).toContain(`localhost:${String(port)}'`);
  expect(config).toContain(`node --run build && node --run ${script}'`);
  expect(spec).toContain("toHaveText('demo-app')");
  expect(spec).toContain(`getByRole('${navigation}', { name: 'Contact' })`);
  expect(gitignore).toContain('playwright-report/\ntest-results/');
  expect(findings).toEqual([]);
});

it('ships the Maestro flows on expo, and only with maestro', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'expo');

  const treeOf = async (e2e: string): Promise<[Tree, unknown[]]> => {
    const plan = plannedOf(questions, catalog, {
      target: 'expo',
      e2e,
    }, 'demo-app');
    const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);

    const tree = ownTreeOf(built);
    const findings = checksRun(built);
    const checked: [Tree, unknown[]] = [tree, findings];

    return checked;
  };

  const scriptsOf = (tree: Tree): Record<string, string> => {
    const packageJson = shareParsed(writtenOf(tree, 'package.json'));

    return stringRecordOf(packageJson, 'scripts');
  };

  const [tree, findings] = await treeOf('maestro');
  const [plain] = await treeOf('none');
  const scripts = scriptsOf(tree);
  const plainScripts = scriptsOf(plain);
  const appConfig = writtenOf(tree, 'app.config.ts');
  const home = writtenOf(tree, 'e2e/home.yaml');
  const contact = writtenOf(tree, 'e2e/contact.yaml');
  const identified = /^appId: com\.anonymous\.demoapp\n---\n/u;
  const plainFlows = plain.writes
    .filter(({ path }) => {
      return path.startsWith('e2e/');
    });

  expect(scripts).toMatchObject({ e2e: 'maestro test e2e' });
  expect(scripts['check']).not.toContain('e2e');
  expect(appConfig).toContain("'com.anonymous.demoapp'");

  expect(home).toMatch(identified);
  expect(contact).toMatch(identified);

  expect(findings).toEqual([]);

  expect(plainScripts).not.toHaveProperty('e2e');
  expect(plainFlows).toEqual([]);
});

const packageJsonsOf = (tree: Tree): Share[] => {
  return tree.writes
    .filter(({ path }) => {
      return path.endsWith('package.json');
    })
    .map(({ content }) => {
      const text = textOf(content);

      return shareParsed(text);
    });
};

const rangesOf = (packageJson: Share): string[] => {
  const dependencies = Object.values(stringRecordOf(packageJson, 'dependencies'));
  const devDependencies = Object.values(stringRecordOf(packageJson, 'devDependencies'));
  const ranges = [...dependencies, ...devDependencies];

  return ranges;
};

const namesOf = (packageJsons: readonly Share[]): string[] => {
  const names = packageJsons
    .flatMap((packageJson) => {
      const dependencies = Object.keys(stringRecordOf(packageJson, 'dependencies'));
      const devDependencies = Object.keys(stringRecordOf(packageJson, 'devDependencies'));
      const packageNames = [...dependencies, ...devDependencies];

      return packageNames;
    });
  const unique = [...new Set(names)];

  return unique
    .toSorted((left, right) => {
      return left.localeCompare(right);
    });
};

const CATALOG_ENTRY = /^ {2}'(?<name>[^']+)': '(?<range>[^']+)'$/u;

const pnpmCatalogOf = (tree: Tree): Record<string, string> => {
  const sections = writtenOf(tree, 'pnpm-workspace.yaml').split('\n\n');
  const block = sections
    .find((section) => {
      return section.startsWith('catalog:\n');
    });

  if (block === undefined) {
    throw new Error('pnpm-workspace.yaml lists no catalog');
  }

  const entries = block
    .split('\n')
    .slice(1)
    .map((line) => {
      const groups = CATALOG_ENTRY.exec(line)?.groups;

      if (groups?.['name'] === undefined || groups['range'] === undefined) {
        throw new Error(`not a catalog entry: ${line}`);
      }

      const entry: [string, string] = [groups['name'], groups['range']];

      return entry;
    });

  return Object.fromEntries(entries);
};

const bunCatalogOf = (tree: Tree): Record<string, string> => {
  const rootPackage = shareParsed(writtenOf(tree, 'package.json'));

  const workspaces = shareOf(rootPackage, 'workspaces');

  return stringRecordOf(workspaces, 'catalog');
};

const CATALOG_CASES: [Host['packageManager'], (tree: Tree) => Record<string, string>][] = [
  ['pnpm', pnpmCatalogOf],
  ['bun', bunCatalogOf],
];

it.each(CATALOG_CASES)('references the catalog from every package under %s', async (manager, catalogOf) => {
  const tree = await managerTreeOf(manager, 'nuxt');
  const packageJsons = packageJsonsOf(tree);
  const ranges = packageJsons.flatMap(rangesOf);
  const uncatalogued = ranges
    .filter((range) => {
      return range !== 'catalog:';
    });
  const catalog = catalogOf(tree);
  const names = namesOf(packageJsons);
  const versions = names
    .map((name) => {
      return VERSIONS[name];
    });
  const listed = Object.keys(catalog);
  const listedVersions = Object.values(catalog);

  expect(packageJsons.length).toBeGreaterThan(1);
  expect(uncatalogued).toEqual([]);
  expect(listed).toEqual(names);
  expect(listedVersions).toEqual(versions);
});

it.each<Host['packageManager']>(['npm', 'yarn'])('writes plain versions and no catalog for %s', async (manager) => {
  const tree = await managerTreeOf(manager, 'nuxt');
  const packageJsons = packageJsonsOf(tree);
  const ranges = packageJsons.flatMap(rangesOf);
  const catalogued = tree.writes
    .filter(({ content }) => {
      return textOf(content).includes('catalog');
    });

  expect(ranges).not.toContain('catalog:');
  expect(catalogued).toEqual([]);
});

it('keeps the workspace globs beside the catalog in the root\'s package.json for bun', async () => {
  const tree = await managerTreeOf('bun', 'vite-react');
  const rootPackage = shareParsed(writtenOf(tree, 'package.json'));
  const packages = stringsOf(shareOf(rootPackage, 'workspaces'), 'packages');

  expect(packages).toEqual(['apps/*', 'packages/*']);
});

const OVERRIDE_FIELDS: [Host['packageManager'], string][] = [
  ['npm', 'overrides'],
  ['yarn', 'resolutions'],
  ['bun', 'overrides'],
];

const ALLOWLIST_FIELDS: [Host['packageManager'], string][] = [['npm', 'allowScripts'], ['bun', 'trustedDependencies']];

it.each(ALLOWLIST_FIELDS)('allows install scripts in the root package.json alone for %s', async (
  manager,
  field,
) => {
  const tree = await managerTreeOf(manager, 'angular-cli');
  const rootPackage = shareParsed(writtenOf(tree, 'package.json'));
  const projectPackage = shareParsed(writtenOf(tree, 'apps/demo-app/package.json'));
  const allowedText = JSON.stringify(rootPackage[field]);

  expect(allowedText).toContain('"lmdb"');
  expect(allowedText).toContain('"sharp"');
  expect(projectPackage).not.toHaveProperty(field);
});

it.each(OVERRIDE_FIELDS)('pins the overrides in the root package.json alone for %s', async (
  manager,
  field,
) => {
  const tree = await managerTreeOf(manager, 'angular-cli');
  const rootPackage = shareParsed(writtenOf(tree, 'package.json'));
  const projectPackage = shareParsed(writtenOf(tree, 'apps/demo-app/package.json'));
  const pins = shareOf(rootPackage, field);
  const pinsText = JSON.stringify(pins);
  const parserPin = String(VERSIONS['oxc-parser']);

  expect(pinsText).toContain(`oxc-parser":"${parserPin}"`);
  expect(projectPackage).not.toHaveProperty(field);
});

it('leaves the workspaces to pnpm-workspace.yaml for pnpm', async () => {
  const tree = await managerTreeOf('pnpm', 'vite-react');
  const rootPackage = contentOf(tree, 'package.json');

  expect(rootPackage).not.toContain('"workspaces"');
});

const RECORDED_FIELDS = [
  'packageManager',
  'engines',
  'devEngines',
];

const recordedOf = (manager: Host['packageManager']): Share => {
  const packageManager = manager === 'bun' ? {} : { packageManager: `${manager}@4.12.0` };
  const floors: Record<Host['packageManager'], string> = {
    pnpm: '>=10.26.0',
    npm: '>=9.6.5',
    yarn: '>=4.0.0',
    bun: '>=1.4.0',
  };
  const recorded = {
    ...packageManager,
    engines: {
      node: '>=22.18.0',
      [manager]: floors[manager],
    },
    devEngines: {
      packageManager: {
        name: manager,
        onFail: 'error',
      },
    },
  };

  return recorded;
};

const RECORDING_MANAGERS: Host['packageManager'][] = [
  'pnpm',
  'npm',
  'yarn',
  'bun',
];

it.each(RECORDING_MANAGERS)('records %s and the node floor at the root only', async (manager) => {
  const tree = await managerTreeOf(manager, 'vite-react');
  const rootPackage = shareParsed(writtenOf(tree, 'package.json'));
  const rootRecorded = pick(rootPackage, RECORDED_FIELDS);
  const expected = recordedOf(manager);
  const projectRecorded = tree.writes
    .filter(({ path }) => {
      return path !== 'package.json' && path.endsWith('package.json');
    })
    .map(({ content }) => {
      const packageJson = shareParsed(textOf(content));

      return pick(packageJson, RECORDED_FIELDS);
    });

  expect(rootRecorded).toEqual(expected);
  expect(projectRecorded).toEqual([{}]);
});

const TARGETS = keysOf(VOCABULARY[0].values);

const privateModulesOf = (tree: Tree): string[] => {
  return tree.writes
    .filter(({ path, content }) => {
      if (!path.endsWith('package.json')) {
        return false;
      }

      const { type, private: isPrivate } = shareParsed(textOf(content));

      return type === 'module' && isPrivate === true;
    })
    .map(({ path }) => {
      return path;
    });
};

it.each(TARGETS)('makes the root and a %s project private ES modules', async (target) => {
  const tree = await managerTreeOf('npm', target);
  const modules = privateModulesOf(tree);
  const folder = target === 'typescript' ? 'packages' : 'apps';

  expect(modules).toEqual([`${folder}/demo-app/package.json`, 'package.json']);
});

it('gives a typescript library the version and entry points its build fills', async () => {
  const tree = await managerTreeOf('npm', 'typescript');
  const packageJson = shareParsed(writtenOf(tree, 'packages/demo-app/package.json'));
  const entryPoints = pick(packageJson, [
    'version',
    'types',
    'exports',
    'files',
  ]);

  expect(entryPoints).toEqual({
    version: '0.0.0',
    types: './dist/index.d.ts',
    exports: {
      '.': {
        types: './dist/index.d.ts',
        default: './dist/index.js',
      },
      './package.json': './package.json',
    },
    files: ['dist'],
  });
});

const HOOK_SCRIPTS: [Host['packageManager'], string, string][] = [
  [
    'pnpm',
    'prepare',
    'postinstall',
  ],
  [
    'npm',
    'prepare',
    'postinstall',
  ],
  [
    'bun',
    'prepare',
    'postinstall',
  ],
  [
    'yarn',
    'postinstall',
    'prepare',
  ],
];

describe.each(LAYOUTS)('the root of a %s', (layout) => {
  it.each(HOOK_SCRIPTS)('installs the hooks on %s from %s', async (manager, script, other) => {
    const tree = await managerTreeOf(manager, 'vite-react', layout);
    const rootPackage = contentOf(tree, 'package.json');

    expect(rootPackage).toContain(`"${script}": "husky"`);
    expect(rootPackage).not.toContain(`"${other}"`);
  });
});

describe('a single layout', () => {
  it.each(TARGETS)('writes %s as one package at the root, no check finding', async (target) => {
    const tree = await managerTreeOf('npm', target, 'single');
    const modules = privateModulesOf(tree);
    const findings = checksRun(tree);
    const nested = tree.writes
      .filter(({ path, content }) => {
        const isMonorepoFile = /^(?:(?:apps|packages)\/|scripts\/startProjects)/u.test(path);

        return isMonorepoFile || textOf(content).includes('demo-app-workspace');
      });

    expect(modules).toEqual(['package.json']);
    expect(nested).toEqual([]);
    expect(findings).toEqual([]);
  });

  it('runs its scripts directly, beside its own configs', async () => {
    const tree = await managerTreeOf('pnpm', 'next', 'single');
    const scripts = rootScriptsIn(tree.writes);
    const staged = writtenOf(tree, 'lint-staged.config.js');
    const settings = writtenOf(tree, 'pnpm-workspace.yaml');

    expect(scripts).toMatchObject({
      'dev': 'next dev',
      'lint:types': 'node scripts/checkBannedPatterns.ts src',
    });

    expect(staged).toContain('`node scripts/typecheckStaged.ts ');
    expect(staged).toContain('stylelint --fix');
    expect(settings).not.toMatch(/^(?:packages|catalog):/mu);
  });
});

it('sets a yarn target up from postinstall, in the project\'s own package.json', async () => {
  const tree = await managerTreeOf('yarn', 'nuxt');
  const projectPackage = contentOf(tree, 'apps/demo-app/package.json');

  expect(projectPackage).toContain('"postinstall": "nuxt prepare"');
  expect(projectPackage).not.toContain('"prepare"');
});

it('installs the inlang plugin at the root for sveltekit, where the project\'s settings read it', async () => {
  const tree = await managerTreeOf('npm', 'sveltekit');
  const rootPackage = contentOf(tree, 'package.json');
  const settings = contentOf(tree, 'apps/demo-app/project.inlang/settings.json');

  expect(rootPackage).toContain('"@inlang/plugin-message-format"');
  expect(settings).toContain('"../../node_modules/@inlang/plugin-message-format/dist/index.js"');
});

it('installs no inlang plugin at the root with no project that reads it', async () => {
  const tree = await managerTreeOf('npm', 'vite-react');
  const rootPackage = contentOf(tree, 'package.json');

  expect(rootPackage).toContain('"typescript"');
  expect(rootPackage).not.toContain('inlang');
});

const PACKAGES_DIR = join(import.meta.dirname, '..', '..', '..', '..', '..');

const PINNED_TIGHTER: Record<string, string> = {
  '@angular/build': '~',
  '@emnapi/core': '',
  '@emnapi/runtime': '',
  '@react-native-async-storage/async-storage': '',
  '@react-native/jest-preset': '',
  '@react-native/metro-config': '',
  '@solidjs/testing-library': '',
  '@tanstack/solid-query': '',
  'expo': '~',
  'expo-constants': '~',
  'expo-linking': '~',
  'expo-localization': '~',
  'expo-router': '~',
  'expo-splash-screen': '~',
  'expo-status-bar': '~',
  'jest-expo': '~',
  'lightningcss': '',
  'nativewind': '',
  'oxc-parser': '',
  'oxc-transform-react': '~',
  'react-native': '',
  'react-native-css': '',
  'react-native-gesture-handler': '~',
  'react-native-reanimated': '',
  'react-native-safe-area-context': '~',
  'react-native-screens': '~',
  'react-native-web': '~',
  'react-native-worklets': '',
  'rolldown': '~',
  'rxjs': '~',
  'typescript': '~',
};

const isManifest = (value: unknown): value is Manifest => {
  return isJsonObject(value)
    && 'name' in value
    && typeof value.name === 'string'
    && 'version' in value
    && typeof value.version === 'string'
    && 'devDependencies' in value
    && isJsonObject(value.devDependencies)
    && Object.values(value.devDependencies)
      .every((range) => {
        return typeof range === 'string';
      });
};

const eslintConfigManifest = async (): Promise<Manifest> => {
  const path = join(PACKAGES_DIR, 'eslint-config', 'package.json');
  const text = await readFile(path, 'utf8');
  const manifest = parsedAs(text, isManifest);

  if (manifest === null) {
    throw new Error(`${path} declares no name, version or devDependencies`);
  }

  return manifest;
};

const catalogEntries = async (): Promise<[string, string][]> => {
  const yaml = await readFile(join(PACKAGES_DIR, '..', 'pnpm-workspace.yaml'), 'utf8');
  const lines = yaml.split('\n');
  const start = lines.indexOf('catalog:');
  const entries: [string, string][] = [];

  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith(' ')) {
      break;
    }

    const trimmed = line.trim();
    const separator = trimmed.indexOf(':');

    const name = trimmed
      .slice(0, separator)
      .replaceAll("'", '');

    const range = trimmed
      .slice(separator + 1)
      .trim();

    entries.push([name, range]);
  }

  return entries;
};

const floorOf = (range: string): number => {
  const version = range.replace(/^[\^~]/u, '');

  return rankOf(version);
};

const staleAgainst = (entries: [string, string][], source: string): string[] => {
  return entries
    .filter(([name, range]) => {
      const shipped = VERSIONS[name];

      return shipped !== undefined && floorOf(shipped) < floorOf(range);
    })
    .map(([name, range]) => {
      return `${name}: VERSIONS has ${String(VERSIONS[name])}, ${source} has ${range}`;
    });
};

describe('VERSIONS', () => {
  it('holds every range to a caret, save the entries pinned tighter for a stated reason', () => {
    for (const [name, range] of Object.entries(VERSIONS)) {
      const operator = PINNED_TIGHTER[name] ?? '^';
      const leading = range.slice(0, operator.length);
      const version = range.slice(operator.length);

      expect(leading, name).toBe(operator);
      expect(version, name).toMatch(/^\d+\.\d+\.\d+(?:-[\da-z.]+)?$/u);
    }
  });

  it('pins the one package a generated project depends on to the version this workspace carries', async () => {
    const { name, version } = await eslintConfigManifest();
    const pinned = VERSIONS[name];

    expect(pinned).toBe(`^${version}`);
  });

  it('ships nothing older than the version the layers were built against', async () => {
    const { devDependencies } = await eslintConfigManifest();
    const dependencies = Object.entries(devDependencies)
      .filter(([, range]) => {
        return range !== 'catalog:';
      });
    const stale = staleAgainst(dependencies, 'eslint-config');

    expect(dependencies.length).toBeGreaterThan(0);
    expect(stale).toEqual([]);
  });

  it('ships nothing older than the version this workspace installs', async () => {
    const entries = await catalogEntries();
    const stale = staleAgainst(entries, 'catalog');

    expect(entries.length).toBeGreaterThan(0);
    expect(stale).toEqual([]);
  });
});

it.each([
  {
    store: 'react-state',
    styling: 'css',
    data: 'fetch',
    transformed: '|\\\\.bun',
    tailwind: false,
    setup: [
      'import \'./setupReactNative\';',
      'import \'./setupI18n\';',
      '',
    ],
  },
  {
    store: 'redux-toolkit',
    styling: 'tailwind',
    data: 'tanstack-query',
    transformed: '|\\\\.bun|immer|react-redux',
    tailwind: true,
    setup: [
      'import \'./setupReactNative\';',
      'import \'./setupI18n\';',
      'import \'./setupQuery\';',
      '',
    ],
  },
  {
    store: 'zustand',
    styling: 'css',
    data: 'tanstack-query',
    transformed: '|\\\\.bun',
    tailwind: false,
    setup: [
      'import \'./setupReactNative\';',
      'import \'./setupI18n\';',
      'import \'./setupQuery\';',
      '',
    ],
  },
])('builds the expo tree with its configs and setup under $store, $styling and $data', async ({
  store,
  styling,
  data,
  transformed,
  tailwind,
  setup,
}) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'expo');
  const plan = plannedOf(questions, catalog, {
    target: 'expo',
    store,
    styling,
    data,
  }, 'demo-app');
  const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const tree = ownTreeOf(built);
  const paths = tree.writes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toEqual(expect.arrayContaining([
    'jest.config.js',
    'app.config.ts',
    'stylelint.config.js',
    '__mocks__/setupTests.ts',
    'eslint.config.ts',
    '.gitignore',
  ]));

  const jestConfig = contentOf(tree, 'jest.config.js');
  const setupTests = contentOf(tree, '__mocks__/setupTests.ts');
  const appConfig = contentOf(tree, 'app.config.ts');
  const stylelintTailwind = contentOf(tree, 'stylelint.config.js')?.includes('\'stylelint-config-tailwindcss\'');
  const eslintConfig = contentOf(tree, 'eslint.config.ts');
  const tailwindEntry = eslintConfig?.includes('entryPoint: \'./src/global.css\'');
  const gitignore = contentOf(tree, '.gitignore');
  const packageJson = contentOf(tree, 'package.json');
  const expoIgnores = [
    '.expo/',
    'dist/',
    'web-build/',
    '.kotlin/',
    '*.orig.*',
    '*.jks',
    '*.p8',
    '*.p12',
    '*.key',
    '*.mobileprovision',
    '.metro-health-check*',
    '*.pem',
    '/ios',
    '/android',
    '',
  ].join('\n');

  expect(jestConfig).toContain('setupFilesAfterEnv: [\'<rootDir>/__mocks__/setupTests.ts\'],');
  expect(jestConfig).toContain(`const transformed = '${transformed}';\n`);
  expect(jestConfig).toContain('transformIgnorePatterns: [modules.replace(');
  expect(setupTests).toBe(setup.join('\n'));
  expect(appConfig).toContain('const name = \'demo-app\';');
  expect(stylelintTailwind).toBe(tailwind);
  expect(eslintConfig).toContain('framework: \'expo\'');
  expect(eslintConfig).toContain('\'expo-env.d.ts\'');
  expect(eslintConfig).toContain('testing: \'jest\'');
  expect(tailwindEntry).toBe(tailwind);
  expect(gitignore).toContain(expoIgnores);
  expect(packageJson).toContain('"android": "expo start --android"');
  expect(packageJson).toContain('"test:coverage": "jest --coverage"');
  expect(packageJson).toContain('"lint:css": "stylelint \\"src/**/*.css\\" --allow-empty-input"');
});

describe('the app config of an expo tree', () => {
  const appConfigOf = async (languages: string[]): Promise<string | undefined> => {
    const questions = await manifestReader();
    const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'expo');
    const plan = plannedOf(questions, catalog, {
      target: 'expo',
      languages,
    }, 'demo-app');
    const built = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
    const tree = ownTreeOf(built);

    return contentOf(tree, 'app.config.ts');
  };

  it('declares the languages chosen', async () => {
    const appConfig = await appConfigOf(['ar']);

    expect(appConfig).toContain("'expo-localization'");
    expect(appConfig).toContain('supportsRTL: true,');
  });

  it('turns right to left off without a language that reads that way', async () => {
    const appConfig = await appConfigOf(['ja']);

    expect(appConfig).toContain('supportsRTL: false,');
  });

  it('is the template, named, identified and left to right, without languages', async () => {
    const appConfig = await appConfigOf([]);
    const template = await readFile(join(TEMPLATES_ROOT, 'shells/expo/base/app.config.ts'), 'utf8');
    const expected = expoConfigWriter(template, 'demo-app', []).replace('linteljs-project-name', 'demo-app');

    expect(appConfig).toBe(expected);
  });
});

describe('three projects in one workspace', () => {
  const HOSTS: Host[] = [
    HOST,
    {
      packageManager: 'npm',
      packageManagerVersion: '11.7.0',
      nodeVersion: '26.0.0',
    },
  ];

  const sharedTreeOf = async (host: Host): Promise<Tree> => {
    const questions = await manifestReader();
    const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, [
      'next',
      'expo',
      'typescript',
    ]);
    const workspace: Answered = {
      agents: ['claude-code', 'cursor'],
    };
    const plan = planResolve({
      directory: 'shop',
      projects: [
        {
          name: 'web',
          answered: {
            ...workspace,
            target: 'next',
          },
        },
        {
          name: 'mobile',
          answered: {
            ...workspace,
            target: 'expo',
          },
        },
        {
          name: 'core',
          answered: {
            ...workspace,
            target: 'typescript',
          },
        },
      ],
      host,
      install: true,
    }, questions, catalogOf);
    const record = configRecord(plan, (target) => {
      const catalog = catalogOf(target);

      return shellOffersOf(questions, catalog);
    });

    return await treeBuild(TEMPLATES_ROOT, questions, plan, record);
  };

  it.each(HOSTS)('pass every check and write each path once under $packageManager', async (host) => {
    const tree = await sharedTreeOf(host);
    const findings = checksRun(tree);

    expect(findings).toEqual([]);
  });

  it('name the root for the workspace and each package.json for its project', async () => {
    const tree = await sharedTreeOf(HOST);
    const names = [
      'package.json',
      'apps/web/package.json',
      'apps/mobile/package.json',
      'packages/core/package.json',
    ]
      .map((path) => {
        const manifest = shareParsed(writtenOf(tree, path));

        return manifest['name'];
      });

    expect(names).toEqual([
      'shop-workspace',
      'web',
      'mobile',
      'core',
    ]);
  });

  it('share one catalog that holds every project\'s packages', async () => {
    const tree = await sharedTreeOf(HOST);
    const workspace = writtenOf(tree, 'pnpm-workspace.yaml');

    expect(workspace).toContain("  'next': ");
    expect(workspace).toContain("  'expo': ");
    expect(workspace).toContain("  'tsdown': ");
  });

  it.each(HOSTS)('install the one React the expo SDK pins under $packageManager', async (host) => {
    const tree = await sharedTreeOf(host);
    const mobile = shareParsed(writtenOf(tree, 'apps/mobile/package.json'));
    const web = shareParsed(writtenOf(tree, 'apps/web/package.json'));
    const pinned = {
      dependencies: {
        'react': '19.3.0',
        'react-dom': '19.3.0',
      },
      devDependencies: {
        '@types/react': '~19.3.0',
        '@types/react-dom': '~19.3.0',
      },
    };

    expect(mobile).toMatchObject(pinned);
    expect(web).toMatchObject(pinned);
  });

  it('keep the rule files of every project for each agent', async () => {
    const tree = await sharedTreeOf(HOST);
    const testing = tree.writes
      .map(({ path }) => {
        return path;
      })
      .filter((path) => {
        return path.startsWith('.cursor/rules/linteljs-testing.');
      });

    expect(testing).toEqual([
      '.cursor/rules/linteljs-testing.next.mdc',
      '.cursor/rules/linteljs-testing.react-native.mdc',
      '.cursor/rules/linteljs-testing.package.mdc',
    ]);
  });

  it('are each listed in the root AGENTS.md', async () => {
    const tree = await sharedTreeOf(HOST);
    const agents = writtenOf(tree, 'AGENTS.md');

    expect(agents).toContain('- `apps/web` - app, next\n- `apps/mobile` - app, expo\n- `packages/core` - package');
  });
});

it.each([
  'angular-cli',
  'expo',
  'nuxt',
  'typescript',
  'vite-crx',
])('writes the scope of a %s project into its package.json and the README alone', async (target) => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const plan = planResolve({
    directory: 'shop',
    projects: [
      {
        name: '@me/ui',
        answered: { target },
      },
    ],
    host: HOST,
  }, questions, () => {
    return catalog;
  });
  const [project] = plan.projects;
  const tree = await treeBuild(TEMPLATES_ROOT, questions, plan, RECORD);
  const scoped = tree.writes
    .filter(({ content }) => {
      return textOf(content).includes('@me/');
    })
    .map(({ path }) => {
      return path;
    });

  expect(scoped).toEqual([`${project.dir}/package.json`, 'README.md']);
});
