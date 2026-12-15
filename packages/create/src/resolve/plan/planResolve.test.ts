import {
  expect,
  it,
} from 'vitest';

import { answersCheck } from '@choices/check/answers/answersCheck';
import { Refused } from '@choices/errors/refused/refusedError';
import { catalogReader } from '@choices/read/catalog/catalogReader';
import { manifestReader, type Question } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';

import { type RawAnswers } from '../types';

import { planResolve } from './planResolve';

const HOST: RawAnswers['host'] = {
  packageManager: 'pnpm',
  packageManagerVersion: '12.9.0',
  nodeVersion: '26.0.0',
};

const RAW: RawAnswers = {
  directory: '/work/My App',
  answered: { target: 'vite-react' },
  host: HOST,
  install: true,
};

const questions = await manifestReader();
const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');

it('plans one project in the target directory with every default filled and all three steps', () => {
  const plan = planResolve(RAW, questions, catalog);
  const filled = answersCheck(questions, catalog, { target: 'vite-react' });

  expect(plan).toEqual({
    workspace: {
      name: 'my-app',
      layout: 'single',
      ...HOST,
    },
    projects: [
      {
        name: 'my-app',
        dir: '.',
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
    layout: 'single',
    typeSafety: 'strict',
    testing: 'vitest',
  });
});

it('leaves install out without dropping the fix that needs it', () => {
  const plan = planResolve({
    ...RAW,
    install: false,
  }, questions, catalog);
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
    }, questions, catalog);
  };

  expect(resolving).toThrow(Refused);
  expect(resolving).toThrow('project name "" does not match ^[a-z0-9]+(-[a-z0-9]+)*$');
});

it('takes the host keys from the host, not from the answers', () => {
  const plan = planResolve({
    ...RAW,
    answered: {
      target: 'vite-react',
      packageManager: 'npm',
      packageManagerVersion: '1.0.0',
      nodeVersion: '1.0.0',
    },
  }, questions, catalog);

  expect(plan.workspace).toEqual({
    name: 'my-app',
    layout: 'single',
    ...HOST,
  });
});

it('places a monorepo app under apps/ and names the workspace for the directory', () => {
  const plan = planResolve({
    ...RAW,
    answered: {
      target: 'vite-react',
      layout: 'monorepo',
    },
  }, questions, catalog);
  const [project] = plan.projects;

  expect(plan.workspace).toEqual({
    name: 'my-app',
    layout: 'monorepo',
    ...HOST,
  });

  expect(project.dir).toBe('apps/my-app');
});

it('places a monorepo typescript project under packages/', async () => {
  const typescript = await catalogReader(questions, TEMPLATES_ROOT, 'typescript');
  const plan = planResolve({
    ...RAW,
    answered: {
      target: 'typescript',
      layout: 'monorepo',
    },
  }, questions, typescript);
  const [project] = plan.projects;

  expect(project.dir).toBe('packages/my-app');
});

it('refuses a layout the manifest names but this code does not know', () => {
  const flat = questions
    .map((question) => {
      if (question.key !== 'layout') {
        return question;
      }

      const widened: Question = {
        ...question,
        values: {
          ...question.values,
          flat: { label: 'Flat' },
        },
      };

      return widened;
    });

  const resolving = (): void => {
    planResolve({
      ...RAW,
      answered: {
        target: 'vite-react',
        layout: 'flat',
      },
    }, flat, catalog);
  };

  expect(resolving).toThrow(Refused);
  expect(resolving).toThrow('the answers name no single target and known layout');
});
