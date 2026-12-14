import { omit, pick } from 'es-toolkit';

import {
  CONFIG_SCHEMA_URL,
  CURRENT_SCHEMA_VERSION,
  WORKSPACE_KEYS,
} from '../constants';
import { type LinteljsConfig } from '../registry';

import {
  configOf,
  isWorkspaceKey,
  projectAnswersOf,
  workspaceConfigOf,
} from './projectUtils';

import type { Answers } from '@config/types';

const ANSWERS: Answers = {
  target: 'typescript',
  layout: 'single',
  testing: 'vitest',
  packageManager: 'pnpm',
  packageManagerVersion: '12.9.0',
  nodeVersion: '26.0.0',
  libraries: [],
  typeSafety: 'strict',
  agents: [],
  plugins: [],
};

describe('isWorkspaceKey', () => {
  it('answers whether a key is recorded once for the workspace', () => {
    const isLayout = isWorkspaceKey('layout');
    const isTarget = isWorkspaceKey('target');

    expect(isLayout).toBe(true);
    expect(isTarget).toBe(false);
  });
});

describe('configOf', () => {
  it('lifts the workspace answers above one unnamed project in a single layout', () => {
    const actual = configOf({ ...ANSWERS }, '@acme/web');
    const expected = {
      $schema: CONFIG_SCHEMA_URL,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      ...pick(ANSWERS, WORKSPACE_KEYS),
      projects: [omit(ANSWERS, WORKSPACE_KEYS)],
    };

    expect(actual).toStrictEqual(expected);
  });

  it('names a monorepo project for its directory, without the scope', () => {
    const actual = configOf({
      ...ANSWERS,
      layout: 'monorepo',
    }, '@acme/web');

    expect(actual).toHaveProperty('projects.0.name', 'web');
  });

  it('kebab-cases a monorepo project name', () => {
    const actual = configOf({
      ...ANSWERS,
      layout: 'monorepo',
    }, '@acme/my_app');

    expect(actual).toHaveProperty('projects.0.name', 'my-app');
  });
});

describe('workspaceConfigOf', () => {
  it('lists every project in order under the first one\'s workspace answers', () => {
    const monorepo = {
      ...ANSWERS,
      layout: 'monorepo',
    };
    const actual = workspaceConfigOf([[monorepo, 'web'], [{
      ...monorepo,
      target: 'typescript',
    }, 'shared']]);

    expect(actual).toHaveProperty('layout', 'monorepo');
    expect(actual).toHaveProperty('projects.0.name', 'web');
    expect(actual).toHaveProperty('projects.1.name', 'shared');
    expect(actual).toHaveProperty('projects.1.target', 'typescript');
    expect(actual).not.toHaveProperty('projects.1.layout');
  });
});

describe('projectAnswersOf', () => {
  it('gives one project the workspace answers and drops its name', () => {
    const config: LinteljsConfig = {
      $schema: CONFIG_SCHEMA_URL,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      ...pick(ANSWERS, WORKSPACE_KEYS),
      layout: 'monorepo',
      projects: [{
        name: 'web',
        ...omit(ANSWERS, WORKSPACE_KEYS),
      }],
    };

    const actual = projectAnswersOf(config, config.projects[0]);
    const expected = {
      ...ANSWERS,
      layout: 'monorepo',
    };

    expect(actual).toStrictEqual(expected);
  });
});
