import { CHECKER_PATH } from '@assemble/build/tree/constants';
import {
  HOOKS_DIR,
  PLUGIN_DIR,
  PLUGIN_FILES,
} from '@assemble/write/constants';
import { REFERENCES_DIR } from '@assemble/write/rule-references/constants';
import { EXTENSIONS_PATH } from '@assemble/write/vscode-extensions/constants';

import { bannedPatternsMerge } from './merge/banned-patterns/bannedPatternsMerge';
import { bunfigMerge } from './merge/bunfig/bunfigMerge';
import { claudeSettingsMerge } from './merge/claude-settings/claudeSettingsMerge';
import { codexMarketplaceMerge } from './merge/codex-marketplace/codexMarketplaceMerge';
import { cursorHooksMerge } from './merge/cursor-hooks/cursorHooksMerge';
import { geminiSettingsMerge } from './merge/gemini-settings/geminiSettingsMerge';
import { gitignoreMerge } from './merge/gitignore/gitignoreMerge';
import { markedBlockMerge } from './merge/marked-block/markedBlockMerge';
import { packageJsonMerge } from './merge/package-json/packageJsonMerge';
import { packageJsonAdditionMerge } from './merge/package-json-addition/packageJsonAdditionMerge';
import { pnpmWorkspaceMerge } from './merge/pnpm-workspace/pnpmWorkspaceMerge';
import { pnpmWorkspaceAdditionMerge } from './merge/pnpm-workspace-addition/pnpmWorkspaceAdditionMerge';
import { vscodeExtensionsMerge } from './merge/vscode-extensions/vscodeExtensionsMerge';
import { yarnrcMerge } from './merge/yarnrc/yarnrcMerge';
import { claudeSettingsStrip } from './strip/claude-settings/claudeSettingsStrip';
import { codexMarketplaceStrip } from './strip/codex-marketplace/codexMarketplaceStrip';
import { cursorHooksStrip } from './strip/cursor-hooks/cursorHooksStrip';
import { geminiSettingsStrip } from './strip/gemini-settings/geminiSettingsStrip';
import { markedBlockStrip } from './strip/marked-block/markedBlockStrip';
import { type PolicyEntry, type StripEntry } from './types';

// Relative to the workspace root or a project dir, first match wins. A path that may be the project's own work has no
// kind or no entry, `scripts/` and `.husky/` among them; an owned one is ours by name or records the answers.
export const POLICY: readonly PolicyEntry[] = [
  { pattern: 'src/typings/**' },
  { pattern: 'src/config/linteljs.ts' },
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
    pattern: 'playwright.config.ts',
    kind: 'birth-only',
  },
  {
    pattern: 'e2e/**',
    kind: 'birth-only',
  },
  {
    pattern: 'vite.config.*',
    kind: 'birth-only',
  },
  {
    pattern: 'vitest.config.*',
    kind: 'birth-only',
  },
  {
    pattern: 'astro.config.*',
    kind: 'birth-only',
  },
  {
    pattern: 'next.config.*',
    kind: 'birth-only',
  },
  {
    pattern: 'nuxt.config.*',
    kind: 'birth-only',
  },
  {
    pattern: 'react-router.config.*',
    kind: 'birth-only',
  },
  {
    pattern: 'metro.config.*',
    kind: 'birth-only',
  },
  {
    pattern: '.babelrc',
    kind: 'birth-only',
  },
  {
    pattern: '.github/workflows/ci.yml',
    kind: 'birth-only',
  },
  {
    pattern: '__mocks__/setupTests.*',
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
    pattern: CHECKER_PATH,
    kind: 'merged',
    merge: bannedPatternsMerge,
  },
  {
    pattern: 'linteljs.config.json',
    kind: 'owned',
  },
  {
    pattern: 'tsconfig.linteljs.json',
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
    pattern: EXTENSIONS_PATH,
    kind: 'merged',
    merge: vscodeExtensionsMerge,
  },
  {
    pattern: 'pnpm-workspace.yaml',
    kind: 'merged',
    merge: pnpmWorkspaceMerge,
  },
  {
    pattern: '.yarnrc.yml',
    kind: 'merged',
    merge: yarnrcMerge,
  },
  {
    pattern: 'bunfig.toml',
    kind: 'merged',
    merge: bunfigMerge,
  },
];

// Under --add the root is a project's already, so its package.json and its catalog only gain what they lack.
export const ADDITION_POLICY: readonly PolicyEntry[] = [
  {
    pattern: 'package.json',
    kind: 'merged',
    merge: packageJsonAdditionMerge,
  },
  {
    pattern: 'pnpm-workspace.yaml',
    kind: 'merged',
    merge: pnpmWorkspaceAdditionMerge,
  },
  ...POLICY,
];

// Our own names, relative to the workspace root; a file outside them is never deleted, one beside ours included.
export const REMOVABLE: readonly string[] = [
  '.github/instructions/linteljs-*',
  '.cursor/rules/linteljs-*',
  '.agents/rules/linteljs-*',
  '.github/hooks/linteljs.json',
  `${REFERENCES_DIR}/**`,
  `${HOOKS_DIR}/codexHooks.json`,
  // 1.x's.
  `${PLUGIN_DIR}/.claude-plugin/marketplace.json`,
  `${HOOKS_DIR}/banned-pattern-guard.sh`,
  `${HOOKS_DIR}/commandParser.js`,
  `${HOOKS_DIR}/eslint-fix-warning.sh`,
  `${HOOKS_DIR}/git-safety-guard.sh`,
  ...Object.values(PLUGIN_FILES).flat(),
];

// What --existing writes beside the agent files, each under its POLICY. Any other file is a starter's: its source, its
// assets and the configs only it needs.
export const STANDARD: readonly string[] = [
  '.claude/**',
  '.github/workflows/ci.yml',
  '.gitignore',
  '.husky/**',
  EXTENSIONS_PATH,
  '.yarnrc.yml',
  'README.md',
  'angular.json',
  'astro.config.*',
  'bunfig.toml',
  'commitlint.config.js',
  'index.html',
  'jest.config.*',
  'lint-staged.config.js',
  'linteljs.config.json',
  'nuxt.config.ts',
  'package.json',
  'playwright.config.ts',
  'pnpm-workspace.yaml',
  'react-router.config.ts',
  'scripts/**',
  'src/typings/**',
  'stylelint.config.js',
  'tsconfig.json',
  'tsdown.config.ts',
  'vite.config.*',
  'vitest.config.*',
];

// What --existing brings up to date and never adds: a starter page alone reads it.
export const REFRESHED: readonly string[] = ['src/config/linteljs.ts'];

// The merged files an agent reads, relative to the workspace root; a project's own AGENTS.md goes by the root's.
export const STRIPPED: readonly StripEntry[] = [
  {
    path: 'AGENTS.md',
    strip: markedBlockStrip,
  },
  {
    path: '.claude/settings.json',
    strip: claudeSettingsStrip,
  },
  {
    path: '.cursor/hooks.json',
    strip: cursorHooksStrip,
  },
  {
    path: '.agents/plugins/marketplace.json',
    strip: codexMarketplaceStrip,
  },
  {
    path: '.gemini/settings.json',
    strip: geminiSettingsStrip,
  },
];

// The root files that hold every project's entries.
export const UNIONS: readonly string[] = [
  'linteljs.config.json',
  'package.json',
  'pnpm-workspace.yaml',
  '.yarnrc.yml',
  'bunfig.toml',
  '.gitignore',
  EXTENSIONS_PATH,
];

export const PROJECT_DIR = /^(?:apps|packages)\/[^/]+\//u;
