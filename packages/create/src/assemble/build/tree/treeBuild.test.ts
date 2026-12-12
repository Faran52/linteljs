import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { answersCheck } from '@choices/check/answers/answersCheck';
import { catalogReader } from '@choices/read/catalog/catalogReader';
import { manifestReader, type Question } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';

import { DISK, type DiskPort } from '../../read/drawer/drawerReader';

import {
  selectionBuild,
  selectionOf,
  treeBuild,
} from './treeBuild';

const vanished = new Set<string>();

vi.mock('@disk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@disk')>();

  const readIfPresent = async (path: string): Promise<string | null> => {
    return vanished.has(path) ? null : await actual.readIfPresent(path);
  };

  const mocked = {
    ...actual,
    readIfPresent,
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
  }),
  'shells/keyed/styling/extra/share.json': JSON.stringify({
    gitignore: ['.env', 'coverage/'],
    allowBuilds: ['@swc/core'],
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
      demo: { label: 'Demo', shell: 'demo' },
      bare: { label: 'Bare', shell: 'bare' },
      keyed: { label: 'Keyed', shell: 'keyed' },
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
    const tree = await treeBuild(root, QUESTIONS, {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    }, 'demo-app');
    const writes = tree.writes
      .map(({ path, source }) => {
        const write = [path, source.replace(`${root}/`, '')];

        return write;
      });

    expect(writes).toEqual([
      ['src/lib/a.ts', 'shared/lib/a.ts'],
      ['src/lib/web.ts', 'shared/platform/web/lib/web.ts'],
      ['src/lib/dup.ts', 'kit/lib/dup.ts'],
      ['src/components/ui/b.test.ts', 'kit/ui/b.test.ts'],
      ['src/components/ui/b.ts', 'kit/ui/b.ts'],
      ['src/lib/dup.ts', 'extra/lib/dup.ts'],
      ['index.html', 'shells/demo/base/index.html'],
      ['src/main.ts', 'shells/demo/base/src/main.ts'],
      ['package.json', 'assemble/write/package-json'],
    ]);
  });

  it('writes the rewritten text where a specifier moved, and the read text elsewhere', async () => {
    const tree = await treeBuild(root, QUESTIONS, {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    }, 'demo-app');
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
      `${JSON.stringify({ name: 'demo-app' }, null, 2)}\n`,
    ]);
  });

  it('keeps one share per folder read, a clash among them unthrown', async () => {
    const tree = await treeBuild(root, QUESTIONS, {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    }, 'demo-app');

    expect(tree.shares).toEqual([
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

  it('leaves the suites out when testing is none', async () => {
    const tree = await treeBuild(root, QUESTIONS, {
      target: 'demo',
      styling: 'plain',
      testing: 'none',
    }, 'demo-app');
    const paths = tree.writes
      .map(({ path }) => {
        return path;
      });

    expect(paths).toEqual([
      'src/lib/a.ts',
      'src/lib/web.ts',
      'src/lib/dup.ts',
      'src/components/ui/b.ts',
      'src/lib/plain.ts',
      'index.html',
      'src/main.ts',
      'package.json',
    ]);
  });

  it('reads an unanswered question\'s off folder', async () => {
    const tree = await treeBuild(root, QUESTIONS, {
      target: 'demo',
      styling: 'forms',
      testing: 'none',
    }, 'demo-app');
    const sources = tree.writes
      .map(({ source }) => {
        return source.replace(`${root}/`, '');
      });

    expect(sources).toContain('forms/libraries/zod-off/lib/unchecked.ts');
  });

  it('reads no other folder of an unanswered question, as a value or as plain paths', async () => {
    const tree = await treeBuild(root, QUESTIONS, {
      target: 'demo',
      styling: 'forms',
      testing: 'none',
    }, 'demo-app');
    const sources = tree.writes
      .map(({ source }) => {
        return source.replace(`${root}/`, '');
      });

    expect(sources).not.toContain('forms/libraries/zod/lib/zod.ts');
  });

  it('writes a shell with no layers and no place as it stands', async () => {
    const tree = await treeBuild(root, QUESTIONS, {
      target: 'bare',
      testing: 'none',
    }, 'demo-app');
    const paths = tree.writes
      .map(({ path }) => {
        return path;
      });

    expect(paths).toEqual(['index.html', 'package.json']);
  });

  it('replaces the name token in every write with the project name', async () => {
    const tree = await treeBuild(root, QUESTIONS, {
      target: 'bare',
      testing: 'none',
    }, 'demo-app');
    const contents = tree.writes
      .map(({ content }) => {
        return content;
      });

    expect(contents).toEqual([
      '<title>demo-app</title>\n',
      `${JSON.stringify({ name: 'demo-app' }, null, 2)}\n`,
    ]);
  });

  it('writes each keyed generated file from the folded share, in folder order without repeats', async () => {
    const tree = await treeBuild(root, QUESTIONS, {
      target: 'keyed',
      styling: 'extra',
      testing: 'none',
    }, 'demo-app');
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
      "  framework: 'react',",
      '});',
      '',
      'export default config;',
      '',
    ].join('\n');

    expect(generated).toEqual([
      [
        'package.json',
        `${JSON.stringify({ name: 'demo-app' }, null, 2)}\n`,
        'assemble/write/package-json',
      ],
      [
        'eslint.config.ts',
        eslintConfig,
        'assemble/write/eslint-config',
      ],
      [
        '.gitignore',
        'dist\n.env\ncoverage/\n',
        'assemble/write/gitignore',
      ],
      [
        'pnpm-workspace.yaml',
        "allowBuilds:\n  '@swc/core': true\n  'msw': true\n",
        'assemble/write/pnpm-workspace',
      ],
    ]);
  });

  it('lists a different selection when a picked folder changes', async () => {
    const extra = await selectionOf(root, QUESTIONS, {
      target: 'demo',
      styling: 'extra',
      testing: 'none',
    });
    const plain = await selectionOf(root, QUESTIONS, {
      target: 'demo',
      styling: 'plain',
      testing: 'none',
    });

    expect(extra).not.toEqual(plain);
  });

  it('builds from a selection the tree treeBuild builds', async () => {
    const answers = {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    };
    const selection = await selectionOf(root, QUESTIONS, answers);
    const built = await selectionBuild(selection, 'demo-app');
    const tree = await treeBuild(root, QUESTIONS, answers, 'demo-app');

    expect(built).toEqual(tree);
  });

  it('reads every file through the reader it is given', async () => {
    const selection = await selectionOf(root, QUESTIONS, {
      target: 'bare',
      testing: 'none',
    });

    const read = async (path: string): Promise<string> => {
      const relative = path.replace(`${root}/`, '');

      return await Promise.resolve(`read ${relative}`);
    };

    const tree = await selectionBuild(selection, 'demo-app', read);
    const contents = tree.writes
      .map(({ content }) => {
        return content;
      });

    expect(contents).toEqual([
      'read shells/bare/base/index.html',
      `${JSON.stringify({ name: 'demo-app' }, null, 2)}\n`,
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
    const answers = {
      target: 'demo',
      styling: 'extra',
      testing: 'vitest',
    };

    const selection = await selectionOf(root, QUESTIONS, answers, disk);
    const plain = await selectionOf(root, QUESTIONS, answers);
    const shell = join(root, 'shells/demo');
    const layer = join(root, 'kit');

    expect(selection).toEqual(plain);
    expect(asked).toContain(shell);
    expect(asked).toContain(layer);
  });

  it('refuses answers with no target', async () => {
    const building = treeBuild(root, QUESTIONS, { target: ['demo'] }, 'demo-app');

    await expect(building).rejects.toThrow('the answers name no target');
  });

  it('refuses a file gone between listing and reading', async () => {
    const gone = join(root, 'kit/ui/b.ts');

    vanished.add(gone);

    const building = treeBuild(root, QUESTIONS, {
      target: 'demo',
      styling: 'plain',
      testing: 'none',
    }, 'demo-app');

    await expect(building).rejects.toThrow(`${gone} is gone`);
  });
});

it('builds the vite-react tree from its defaults', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'react');
  const answers = answersCheck(questions, catalog, { target: 'react' });
  const tree = await treeBuild(TEMPLATES_ROOT, questions, answers, 'demo-app');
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
    'pnpm-workspace.yaml',
  ]));

  expect(paths).not.toContain('tsconfig.json');
});

it('lists the same selection for answers that differ only in layout and type safety', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'react');
  const defaults = answersCheck(questions, catalog, { target: 'react' });
  const varied = answersCheck(questions, catalog, {
    target: 'react',
    layout: 'monorepo',
    typeSafety: 'relaxed',
  });
  const defaultSelection = await selectionOf(TEMPLATES_ROOT, questions, defaults);
  const variedSelection = await selectionOf(TEMPLATES_ROOT, questions, varied);

  expect(varied).not.toEqual(defaults);

  expect(variedSelection).toEqual(defaultSelection);
});
