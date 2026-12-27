import {
  expect,
  it,
} from 'vitest';

import { answersCheck } from '@choices/check/answers/answersCheck';
import { Refused } from '@choices/errors/refused/refusedError';
import { type Catalog, catalogReader } from '@choices/read/catalog/catalogReader';
import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { manifestReader, type Question } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';

import { type RawAnswers, type RawProject } from '../types';

import { planResolve } from './planResolve';

const HOST: RawAnswers['host'] = {
  packageManager: 'pnpm',
  packageManagerVersion: '12.9.0',
  nodeVersion: '26.0.0',
};

const RAW: RawAnswers = {
  directory: '/work/My App',
  projects: [{ answered: { target: 'vite-react' } }],
  host: HOST,
  install: true,
};

const questions = await manifestReader();
const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');

it('plans one project in the target directory with every default filled and all three steps', () => {
  const plan = planResolve(RAW, questions, () => {
    return catalog;
  });
  const filled = answersCheck(questions, catalog, { target: 'vite-react' });

  expect(plan).toEqual({
    workspace: {
      name: 'my-app',
      packageName: 'my-app',
      isMonorepo: true,
      ...HOST,
    },
    projects: [
      {
        name: 'my-app',
        packageName: 'my-app',
        dir: 'apps/my-app',
        shell: 'vite-react',
        answers: filled,
      },
    ],
    steps: [
      {
        id: 'git-init',
        needs: [],
      },
      {
        id: 'install',
        needs: [],
      },
      {
        id: 'fix',
        needs: ['install'],
      },
    ],
  });

  expect(filled).toMatchObject({
    typeSafety: 'strict',
    testing: 'vitest',
  });
});

it.each([
  ['vite-react', '@me/app'],
  ['typescript', 'core'],
])('plans the one %s project of a single layout at the root, under its own name', async (target, workspaceName) => {
  const shellCatalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const plan = planResolve({
    ...RAW,
    workspaceName,
    projects: [{ answered: { target, layout: 'single' } }],
  }, questions, () => {
    return shellCatalog;
  });

  expect(plan.workspace.isMonorepo).toBe(false);

  expect(plan.projects).toMatchObject([{
    packageName: workspaceName,
    dir: '.',
  }]);
});

it('leaves install out without dropping the fix that needs it', () => {
  const plan = planResolve({
    ...RAW,
    install: false,
  }, questions, () => {
    return catalog;
  });
  const ids = plan.steps
    .map((step) => {
      return step.id;
    });

  expect(ids).toEqual(['git-init', 'fix']);
});

it('refuses a directory whose name is no project name', () => {
  const resolving = (): void => {
    planResolve({
      ...RAW,
      directory: '/work/___',
    }, questions, () => {
      return catalog;
    });
  };

  expect(resolving).toThrow(Refused);
  expect(resolving).toThrow('project name "" does not match ^[a-z0-9]+(-[a-z0-9]+)*$');
});

it('takes the host keys from the host, not from the answers', () => {
  const plan = planResolve({
    ...RAW,
    projects: [
      {
        answered: {
          target: 'vite-react',
          packageManager: 'npm',
          packageManagerVersion: '1.0.0',
          nodeVersion: '1.0.0',
        },
      },
    ],
  }, questions, () => {
    return catalog;
  });

  expect(plan.workspace).toEqual({
    name: 'my-app',
    packageName: 'my-app',
    isMonorepo: true,
    ...HOST,
  });
});

it('names the workspace as it is given, not for the directory', () => {
  const plan = planResolve({
    ...RAW,
    workspaceName: '@acme/shop',
    projects: [
      {
        name: 'web',
        answered: { target: 'vite-react' },
      },
    ],
  }, questions, () => {
    return catalog;
  });

  expect(plan.workspace.name).toBe('shop');
});

it('places a typescript project under packages/', async () => {
  const typescript = await catalogReader(questions, TEMPLATES_ROOT, 'typescript');
  const plan = planResolve({
    ...RAW,
    projects: [
      {
        answered: { target: 'typescript' },
      },
    ],
  }, questions, () => {
    return typescript;
  });
  const [project] = plan.projects;

  expect(project.dir).toBe('packages/my-app');
});

it('plans several projects, each under its own name, folder and answers', async () => {
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, ['next', 'typescript']);
  const plan = planResolve({
    ...RAW,
    projects: [
      {
        name: 'web',
        answered: { target: 'next' },
      },
      {
        name: 'core',
        answered: { target: 'typescript' },
      },
    ],
  }, questions, catalogOf);

  expect(plan.workspace).toMatchObject({
    name: 'my-app',
    packageName: 'my-app',
  });

  expect(plan.projects).toMatchObject([
    {
      name: 'web',
      dir: 'apps/web',
      shell: 'next',
      answers: { target: 'next' },
    },
    {
      name: 'core',
      dir: 'packages/core',
      shell: 'typescript',
      answers: { target: 'typescript' },
    },
  ]);
});

it.each([
  [
    'no frontend-design for packages alone',
    ['typescript', 'typescript'],
    ['ponytail', 'context7'],
  ],
  [
    'one list for a package beside an app',
    ['typescript', 'next'],
    [
      'ponytail',
      'context7',
      'frontend-design',
    ],
  ],
])('gives a workspace %s', async (_, targets, expected) => {
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targets);
  const [first, second] = targets
    .map((target, index) => {
      const project: RawProject = {
        name: `project-${String(index)}`,
        answered: {
          target,
        },
      };

      return project;
    });

  if (first === undefined || second === undefined) {
    throw new Error('a plan here holds two projects');
  }

  const plan = planResolve({
    ...RAW,
    projects: [first, second],
  }, questions, catalogOf);
  const plugins = plan.projects
    .map(({ answers }) => {
      return answers.plugins;
    });

  expect(plugins).toEqual([expected, expected]);
});

it.each([
  [
    'a project whose name is no project name',
    'Web',
    { target: 'vite-react' },
    'project name "Web" does not match',
  ],
  [
    'a project named like the root package',
    'my-app-workspace',
    { target: 'vite-react' },
    'project name "my-app-workspace" is the root package\'s',
  ],
  [
    'answers with no target',
    'web',
    {},
    'the answers name no single target',
  ],
])('refuses %s', (_, name, answered, message) => {
  const resolving = (): void => {
    planResolve({
      ...RAW,
      projects: [
        {
          name,
          answered,
        },
      ],
    }, questions, () => {
      return catalog;
    });
  };

  expect(resolving).toThrow(Refused);
  expect(resolving).toThrow(message);
});

it('records an empty list for a workspace question no project is asked', () => {
  const shared = questions
    .map((question) => {
      const scoped: Question = question.key === 'languages'
        ? {
            ...question,
            scope: 'workspace',
          }
        : question;

      return scoped;
    });
  const untranslated: Catalog = {
    ...catalog,
    languages: [],
  };
  const plan = planResolve(RAW, shared, () => {
    return untranslated;
  });
  const [project] = plan.projects;

  expect(project.answers.languages).toStrictEqual([]);
});

it('keeps the npm name given for package.json, and drops its scope from the project', () => {
  const plan = planResolve({
    ...RAW,
    workspaceName: '@acme/my_app',
  }, questions, () => {
    return catalog;
  });
  const [project] = plan.projects;

  expect(project.name).toBe('my-app');

  expect(plan.workspace).toMatchObject({
    name: 'my-app',
    packageName: '@acme/my_app',
  });
});

it('keeps the scope of the one project that takes the workspace\'s name', () => {
  const plan = planResolve({
    ...RAW,
    workspaceName: '@acme/my_shop',
  }, questions, () => {
    return catalog;
  });
  const [project] = plan.projects;

  expect(plan.workspace.packageName).toBe('@acme/my_shop');

  expect(project).toMatchObject({
    name: 'my-shop',
    packageName: '@acme/my-shop',
    dir: 'apps/my-shop',
  });
});

it('puts a scoped project in the folder of its unscoped name', () => {
  const plan = planResolve({
    ...RAW,
    projects: [
      {
        name: '@me/ui',
        answered: { target: 'vite-react' },
      },
    ],
  }, questions, () => {
    return catalog;
  });
  const [project] = plan.projects;

  expect(project).toMatchObject({
    name: 'ui',
    packageName: '@me/ui',
    dir: 'apps/ui',
  });
});
