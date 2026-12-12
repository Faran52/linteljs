import { readFile } from 'node:fs/promises';
import { join, parse } from 'node:path';

import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { TEMPLATES_ROOT } from './pathUtils';

const SKILL = 'project/plugins/linteljs/skills/linteljs/SKILL.md';

describe('TEMPLATES_ROOT', () => {
  it('points at the assets directory the shipped files actually live in', async () => {
    const skill = await readFile(join(TEMPLATES_ROOT, SKILL), 'utf8');

    expect(skill).toContain('name: linteljs');
  });

  it('stops at the filesystem root when no templates directory sits above it', async () => {
    vi.resetModules();

    vi.doMock('node:fs', async (importOriginal) => {
      const actual = await importOriginal<typeof import('node:fs')>();
      const fs = {
        ...actual,
        existsSync: () => {
          return false;
        },
      };
      return fs;
    });

    const { TEMPLATES_ROOT: root } = await import('./pathUtils');

    vi.doUnmock('node:fs');

    expect(root).toBe(join(parse(root).root, 'templates'));
  });
});
