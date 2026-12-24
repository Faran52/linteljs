import {
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  expect,
  it,
} from 'vitest';

import { TEMPLATES_ROOT } from '@disk';
import { planResolve } from '@resolve/plan/planResolve';
import { type Plan, type RawAnswers } from '@resolve/types';

import { configRecord } from '../../record/config/configRecord';
import { shellOffersOf } from '../../utils/shellUtils';
import { catalogsReader } from '../catalogs/catalogsReader';
import { type Answered, manifestReader } from '../manifest/manifestReader';

import { workspaceReader } from './workspaceReader';

const HOST: RawAnswers['host'] = {
  packageManager: 'npm',
  packageManagerVersion: '12.0.0',
  nodeVersion: '26.0.0',
};

const questions = await manifestReader();
const targets = questions
  .filter((question) => {
    return question.key === 'target';
  })
  .flatMap(({ values }) => {
    return Object.keys(values);
  });
const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targets);

const recordOf = (plan: Plan): string => {
  return configRecord(plan, (target) => {
    const catalog = catalogOf(target);

    return shellOffersOf(questions, catalog);
  });
};

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-workspace-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

const written = async (workspace: Answered): Promise<string> => {
  const [first = '', ...rest] = targets;

  const projectOf = (target: string) => {
    const project = {
      name: target,
      answered: {
        ...workspace,
        target,
        layout: 'monorepo',
      },
    };

    return project;
  };

  const plan = planResolve({
    directory: '/work/shop',
    projects: [projectOf(first), ...rest.map(projectOf)],
    host: HOST,
    install: false,
  }, questions, catalogOf);
  const text = recordOf(plan);

  await writeFile(join(root, 'linteljs.config.json'), text);

  return text;
};

it.each<[string, Answered]>([
  ['the default workspace answers', {}],
  [
    'no agent',
    {
      agents: [],
      typeSafety: 'relaxed',
    },
  ],
])('reads every shell with %s back into answers that plan the same record', async (_, given) => {
  const text = await written(given);

  const {
    host,
    answers,
    projects,
  } = await workspaceReader(root, questions, catalogOf);
  const plan = planResolve({
    directory: root,
    workspaceName: 'shop',
    projects,
    host,
    install: false,
  }, questions, catalogOf);
  const again = recordOf(plan);

  expect(host).toStrictEqual(HOST);
  expect(answers).toMatchObject(given);
  expect(again).toBe(text);
});

it('reads the name of the root package.json, and none where no manifest has one', async () => {
  await written({});

  const unnamed = await workspaceReader(root, questions, catalogOf);

  await writeFile(join(root, 'package.json'), '{ "private": true }\n');

  const nameless = await workspaceReader(root, questions, catalogOf);

  await writeFile(join(root, 'package.json'), '{ "name": "shop-workspace" }\n');

  const named = await workspaceReader(root, questions, catalogOf);

  expect(unnamed).not.toHaveProperty('rootName');
  expect(nameless).not.toHaveProperty('rootName');
  expect(named.rootName).toBe('shop-workspace');
});

it('reads the name of a project beside its answers, not as one', async () => {
  await written({});

  const { projects: [project] } = await workspaceReader(root, questions, catalogOf);

  expect(project.name).toBe(targets[0]);
  expect(project.answered).not.toHaveProperty('name');
});

it('refuses a directory with no config', async () => {
  const reading = workspaceReader(root, questions, catalogOf);

  await expect(reading).rejects.toThrow('there is no linteljs.config.json here');
});

it('refuses a config the strict parser refuses', async () => {
  const text = await written({});
  const broken = text.replace('"monorepo"', '"nested"');

  await writeFile(join(root, 'linteljs.config.json'), broken);

  const reading = workspaceReader(root, questions, catalogOf);

  await expect(reading).rejects.toThrow('layout must be one of');
});

it('names create --existing for a 1.x config', async () => {
  await writeFile(join(root, 'lintel.config.json'), '{}\n');

  const reading = workspaceReader(root, questions, catalogOf);

  await expect(reading).rejects.toThrow('run create --existing and answer again, then delete it');
});

it('reads linteljs.config.json while a 1.x config is still beside it', async () => {
  const text = await written({});

  await writeFile(join(root, 'linteljs.config.json'), text);
  await writeFile(join(root, 'lintel.config.json'), '{}\n');

  const { answers } = await workspaceReader(root, questions, catalogOf);

  expect(answers.layout).toBe('monorepo');
});
