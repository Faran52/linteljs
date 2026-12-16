import { HOOKS_DIR, PLUGIN_FILES } from '@assemble/write/constants';
import { REFERENCES_DIR } from '@assemble/write/rule-references/constants';

import { claudeSettingsMerge } from './merge/claude-settings/claudeSettingsMerge';
import { codexMarketplaceMerge } from './merge/codex-marketplace/codexMarketplaceMerge';
import { cursorHooksMerge } from './merge/cursor-hooks/cursorHooksMerge';
import { geminiSettingsMerge } from './merge/gemini-settings/geminiSettingsMerge';
import { gitignoreMerge } from './merge/gitignore/gitignoreMerge';
import { markedBlockMerge } from './merge/marked-block/markedBlockMerge';
import { packageJsonMerge } from './merge/package-json/packageJsonMerge';
import { pnpmWorkspaceMerge } from './merge/pnpm-workspace/pnpmWorkspaceMerge';
import { type PolicyEntry } from './types';

// Relative to the workspace root or a project dir, first match wins; a path none matches is ask-backup.
export const POLICY: readonly PolicyEntry[] = [
  {
    pattern: 'src/typings/**',
    kind: 'ask-backup',
  },
  {
    pattern: 'src/config/linteljs.ts',
    kind: 'owned',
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
    pattern: 'CLAUDE.md',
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
    pattern: '.claude/settings.json',
    kind: 'merged',
    merge: claudeSettingsMerge,
  },
  {
    pattern: '.claude/**',
    kind: 'owned',
  },
  {
    pattern: '.github/instructions/linteljs-*',
    kind: 'owned',
  },
  {
    pattern: '.github/hooks/linteljs.json',
    kind: 'owned',
  },
  {
    pattern: '.cursor/rules/linteljs-*',
    kind: 'owned',
  },
  {
    pattern: '.agents/rules/linteljs-*',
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
    merge: packageJsonMerge,
  },
  {
    pattern: 'AGENTS.md',
    kind: 'merged',
    merge: markedBlockMerge,
  },
  {
    pattern: '.cursor/hooks.json',
    kind: 'merged',
    merge: cursorHooksMerge,
  },
  {
    pattern: '.agents/plugins/marketplace.json',
    kind: 'merged',
    merge: codexMarketplaceMerge,
  },
  {
    pattern: '.gemini/settings.json',
    kind: 'merged',
    merge: geminiSettingsMerge,
  },
  {
    pattern: '.gitignore',
    kind: 'merged',
    merge: gitignoreMerge,
  },
  {
    pattern: 'pnpm-workspace.yaml',
    kind: 'merged',
    merge: pnpmWorkspaceMerge,
  },
];

// Our own names, relative to the workspace root; a file outside them is never deleted, one beside ours included.
export const REMOVABLE: readonly string[] = [
  '.github/instructions/linteljs-*',
  '.cursor/rules/linteljs-*',
  '.agents/rules/linteljs-*',
  '.github/hooks/linteljs.json',
  `${REFERENCES_DIR}/**`,
  `${HOOKS_DIR}/codexHooks.json`,
  ...Object.values(PLUGIN_FILES).flat(),
];

export const PROJECT_DIR = /^(?:apps|packages)\/[^/]+\//u;
