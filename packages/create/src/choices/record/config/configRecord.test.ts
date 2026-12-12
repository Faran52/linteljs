import { type OffersOf, shippedOffers } from '@mocks/shippedOffers';
import {
  beforeAll,
  expect,
  it,
} from 'vitest';

import {
  CONFIG_SCHEMA_URL,
  parseLinteljsConfig,
} from '@answers';

import { configRecord } from './configRecord';

let offersOf: OffersOf;

beforeAll(async () => {
  offersOf = await shippedOffers();
});

it('records the workspace answers once and each project under projects, defaults filled', () => {
  const text = configRecord([
    {
      name: 'web',
      answers: {
        target: 'vite-react',
        layout: 'monorepo',
        agents: ['claude-code'],
      },
    },
    {
      name: 'lib',
      answers: {
        target: 'typescript',
        layout: 'monorepo',
      },
    },
  ], offersOf);
  const parsed: unknown = JSON.parse(text);

  const closed = text.endsWith('}\n');

  expect(closed).toBe(true);

  expect(parsed).toMatchObject({
    $schema: CONFIG_SCHEMA_URL,
    schemaVersion: 2,
    layout: 'monorepo',
    agents: ['claude-code'],
    projects: [
      {
        name: 'web',
        target: 'vite-react',
      },
      {
        name: 'lib',
        target: 'typescript',
        testing: 'vitest',
      },
    ],
  });
});

it('records a question\'s own none, and a choice whose value is none', () => {
  const text = configRecord([{
    name: 'app',
    answers: {
      target: 'vite-react',
      e2e: 'none',
      testing: 'none',
    },
  }], offersOf);
  const parsed: unknown = JSON.parse(text);

  expect(parsed).toHaveProperty([
    'projects',
    0,
    'e2e',
  ], 'none');

  expect(parsed).toHaveProperty([
    'projects',
    0,
    'testing',
  ], 'none');
});

it('reads a recorded none back as absent', () => {
  const text = configRecord([{
    name: 'app',
    answers: {
      target: 'vite-react',
      e2e: 'none',
    },
  }], offersOf);
  const config = parseLinteljsConfig(text, offersOf);
  const [project] = config.projects;

  expect(project).not.toHaveProperty('e2e');
});

it('throws on a record the config reader refuses', () => {
  const recording = (): string => {
    return configRecord([{
      name: 'app',
      answers: { target: 'cobol' },
    }], offersOf);
  };

  expect(recording).toThrow(/target/u);
});
