import { gitignoreMerge } from './merge/gitignore/gitignoreMerge';
import { packageJsonMerge } from './merge/package-json/packageJsonMerge';
import { pnpmWorkspaceMerge } from './merge/pnpm-workspace/pnpmWorkspaceMerge';
import { type Merge, type PolicyEntry } from './types';

// Relative to the workspace root or a project dir, first match wins; a path none matches is ask-backup.
export const POLICY: readonly PolicyEntry[] = [
  {
    pattern: 'src/typings/**',
    kind: 'ask-backup',
  },
  {
    pattern: 'src/**',
    kind: 'birth-only',
  },
  {
    pattern: 'README.md',
    kind: 'birth-only',
  },
  {
    pattern: 'index.html',
    kind: 'birth-only',
  },
  {
    pattern: 'angular.json',
    kind: 'birth-only',
  },
  {
    pattern: 'app.json',
    kind: 'birth-only',
  },
  {
    pattern: 'app.config.ts',
    kind: 'birth-only',
  },
  {
    pattern: 'tsdown.config.ts',
    kind: 'birth-only',
  },
  {
    pattern: 'jest.config.*',
    kind: 'birth-only',
  },
  {
    pattern: 'manifest.json',
    kind: 'birth-only',
  },
  {
    pattern: 'manifest.*.json',
    kind: 'birth-only',
  },
  {
    pattern: 'plugins/linteljs/**',
    kind: 'owned',
  },
  {
    pattern: '.claude/**',
    kind: 'owned',
  },
  {
    pattern: 'scripts/**',
    kind: 'owned',
  },
  {
    pattern: '.husky/**',
    kind: 'owned',
  },
  {
    pattern: 'linteljs.config.json',
    kind: 'owned',
  },
  {
    pattern: 'package.json',
    kind: 'merged',
  },
  {
    pattern: '.gitignore',
    kind: 'merged',
  },
  {
    pattern: 'pnpm-workspace.yaml',
    kind: 'merged',
  },
];

export const MERGES: Readonly<Record<string, Merge>> = {
  '.gitignore': gitignoreMerge,
  'package.json': packageJsonMerge,
  'pnpm-workspace.yaml': pnpmWorkspaceMerge,
};

export const PROJECT_DIR = /^(?:apps|packages)\/[^/]+\//u;
