import { omit, pick } from 'es-toolkit';

import {
  CONFIG_SCHEMA_URL,
  CURRENT_SCHEMA_VERSION,
  WORKSPACE_KEYS,
} from '../constants';

import { isWorkspaceKey, workspaceConfigOf } from './projectUtils';

import type { Answers } from '@config/types';

const ANSWERS: Answers = {
  target: 'typescript',
  layout: 'monorepo',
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
    const isTypeSafety = isWorkspaceKey('typeSafety');
    const isTarget = isWorkspaceKey('target');

    expect(isTypeSafety).toBe(true);
    expect(isTarget).toBe(false);
  });
});

describe('workspaceConfigOf, for one project', () => {
  it('lifts the workspace answers above the project', () => {
    const actual = workspaceConfigOf([[{ ...ANSWERS }, 'web']]);
    const expected = {
      $schema: CONFIG_SCHEMA_URL,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      ...pick(ANSWERS, WORKSPACE_KEYS),
      projects: [{ name: 'web', ...omit(ANSWERS, WORKSPACE_KEYS) }],
    };

    expect(actual).toStrictEqual(expected);
  });
});

describe('workspaceConfigOf', () => {
  it('lists every project in order under the first one\'s workspace answers', () => {
    const second = { ...ANSWERS, target: 'next' };
    const actual = workspaceConfigOf([[{ ...ANSWERS }, 'web'], [second, 'shared']]);

    expect(actual).toHaveProperty('typeSafety', 'strict');
    expect(actual).toHaveProperty('projects.0.name', 'web');
    expect(actual).toHaveProperty('projects.1.name', 'shared');
    expect(actual).toHaveProperty('projects.1.target', 'next');
    expect(actual).not.toHaveProperty('projects.1.typeSafety');
  });
});
