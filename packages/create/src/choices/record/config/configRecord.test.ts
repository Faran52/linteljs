import { type OffersOf, shippedOffers } from '@mocks/shippedOffers';
import { omit } from 'es-toolkit';
import {
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import { QUESTIONS } from '@config/vocabulary';

import { isJsonObject, keysOf } from '@utils/objectUtils';

import {
  CONFIG_SCHEMA_URL,
  parseLinteljsConfig,
  WORKSPACE_KEYS,
} from '@answers';
import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve';

import { catalogReader } from '../../read/catalog/catalogReader';
import { manifestReader } from '../../read/manifest/manifestReader';

import { configRecord } from './configRecord';

import type { TargetId } from '@config/types';
import type { Plan } from '@resolve/types';

interface Recorded {
  projects: [object, ...object[]];
}

const SHELLS = keysOf(QUESTIONS[0].values);

const planOf = async (target: TargetId): Promise<Plan> => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);

  return planResolve({
    directory: '/work/app',
    projects: [{ answered: { target } }],
    host: {
      packageManager: 'pnpm',
      packageManagerVersion: '12.9.0',
      nodeVersion: '26.0.0',
    },
    install: true,
  }, questions, () => {
    return catalog;
  });
};

const isRecorded = (value: unknown): value is Recorded => {
  return isJsonObject(value) && 'projects' in value && Array.isArray(value.projects);
};

const projectKeysOf = (text: string): Set<string> => {
  const parsed: unknown = JSON.parse(text);

  if (!isRecorded(parsed)) {
    throw new Error('not a recorded config');
  }

  const [project] = parsed.projects;
  const keys = Object.keys(project)
    .filter((key) => {
      return key !== 'name';
    });

  return new Set(keys);
};

let offersOf: OffersOf;

beforeAll(async () => {
  offersOf = await shippedOffers();
});

describe.each(SHELLS)('the default plan of %s', (shell) => {
  it('round-trips through the config reader', async () => {
    const plan = await planOf(shell);
    const text = configRecord(plan, offersOf);

    const config = parseLinteljsConfig(text, offersOf);
    const [project] = config.projects;

    expect(project.target).toBe(shell);
  });

  it('records under the project exactly the keys it answers, each one its shell requires among them', async () => {
    const plan = await planOf(shell);
    const text = configRecord(plan, offersOf);
    const recordedKeys = projectKeysOf(text);

    const workspaceKeys = new Set<string>(WORKSPACE_KEYS);
    const [project] = plan.projects;
    const answeredKeys = Object.keys(project.answers);
    const answered = new Set(answeredKeys)
      .difference(workspaceKeys);
    const missing = new Set<string>(offersOf(shell).required)
      .difference(workspaceKeys)
      .difference(recordedKeys);

    expect(recordedKeys).toEqual(answered);
    expect(missing).toEqual(new Set());
  });
});

it('records the workspace above projects and the project under its name', async () => {
  const plan = await planOf('vite-react');
  const [project] = plan.projects;
  const monorepo: Plan = {
    ...plan,
    workspace: {
      ...plan.workspace,
      layout: 'monorepo',
    },
    projects: [{
      ...project,
      name: 'web',
      answers: {
        ...project.answers,
        layout: 'monorepo',
      },
    }],
  };

  const text = configRecord(monorepo, offersOf);

  const closed = text.endsWith('}\n');
  expect(closed).toBe(true);

  const parsed: unknown = JSON.parse(text);

  expect(parsed).toMatchObject({
    $schema: CONFIG_SCHEMA_URL,
    schemaVersion: 2,
    layout: 'monorepo',
    packageManagerVersion: '12.9.0',
    nodeVersion: '26.0.0',
    projects: [{
      name: 'web',
      target: 'vite-react',
    }],
  });
});

it('records a resolved monorepo plan that reads back with the project under its name', async () => {
  const questions = await manifestReader();
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, 'vite-react');
  const plan = planResolve({
    directory: '/work/app',
    projects: [
      {
        answered: {
          target: 'vite-react',
          layout: 'monorepo',
        },
      },
    ],
    host: {
      packageManager: 'pnpm',
      packageManagerVersion: '12.9.0',
      nodeVersion: '26.0.0',
    },
    install: true,
  }, questions, () => {
    return catalog;
  });

  const text = configRecord(plan, offersOf);
  const config = parseLinteljsConfig(text, offersOf);
  const [project] = config.projects;

  expect(config.layout).toBe('monorepo');
  expect(project.name).toBe('app');
  expect(text).not.toContain('"dir"');
});

it('records every project of a plan, in order, under one set of workspace answers', async () => {
  const web = await planOf('next');
  const core = await planOf('typescript');
  const plan: Plan = {
    ...web,
    workspace: {
      ...web.workspace,
      layout: 'monorepo',
    },
    projects: [
      {
        ...web.projects[0],
        name: 'web',
        answers: {
          ...web.projects[0].answers,
          layout: 'monorepo',
        },
      },
      {
        ...core.projects[0],
        name: 'core',
        answers: {
          ...core.projects[0].answers,
          layout: 'monorepo',
        },
      },
    ],
  };

  const text = configRecord(plan, offersOf);
  const config = parseLinteljsConfig(text, offersOf);

  expect(config.projects).toMatchObject([
    {
      name: 'web',
      target: 'next',
    },
    {
      name: 'core',
      target: 'typescript',
    },
  ]);

  expect(config.projects[1]).not.toHaveProperty('agents');
});

it('refuses a plan whose project lacks a key its shell offers, naming it', async () => {
  const plan = await planOf('vite-react');
  const [project] = plan.projects;
  const lacking: Plan = {
    ...plan,
    projects: [
      {
        ...project,
        answers: omit(project.answers, ['testing']),
      },
    ],
  };

  const recording = (): string => {
    return configRecord(lacking, offersOf);
  };

  expect(recording).toThrow('linteljs.config.json is missing testing for vite-react');
});

it('records a text the reader refuses once it says schema version 1', async () => {
  const plan = await planOf('vite-react');
  const recorded = configRecord(plan, offersOf);
  const versionOne = recorded.replace('"schemaVersion": 2', '"schemaVersion": 1');

  const reading = (): ReturnType<typeof parseLinteljsConfig> => {
    return parseLinteljsConfig(versionOne, offersOf);
  };

  expect(reading).toThrow('linteljs.config.json schema version 1 is no longer read; run linteljs-core migrate');
});

it('records a text the reader refuses once nodeVersion is dropped, naming it', async () => {
  const plan = await planOf('vite-react');
  const recorded = configRecord(plan, offersOf);
  const withoutNode = recorded.replace('  "nodeVersion": "26.0.0",\n', '');

  const reading = (): ReturnType<typeof parseLinteljsConfig> => {
    return parseLinteljsConfig(withoutNode, offersOf);
  };

  expect(reading).toThrow('linteljs.config.json is missing nodeVersion for vite-react');
});
