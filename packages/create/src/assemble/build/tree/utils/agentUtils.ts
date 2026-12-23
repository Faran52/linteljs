import { posix } from 'node:path';

import { type PackageManager } from '@config/types';

import { parsedAs } from '@utils/objectUtils';

import { type TreeWrite } from '../../../../verify/constants';
import { isShare, shareOf } from '../../../utils/shareUtils';
import { agentsMdWriter } from '../../../write/agents-md/agentsMdWriter';
import { antigravityRulesWriter } from '../../../write/antigravity-rules/antigravityRulesWriter';
import { claudeMdWriter } from '../../../write/claude-md/claudeMdWriter';
import { claudeSettingsWriter } from '../../../write/claude-settings/claudeSettingsWriter';
import { codexHooksWriter } from '../../../write/codex-hooks/codexHooksWriter';
import { codexMarketplaceWriter } from '../../../write/codex-marketplace/codexMarketplaceWriter';
import { copilotHooksWriter } from '../../../write/copilot-hooks/copilotHooksWriter';
import { copilotRulesWriter } from '../../../write/copilot-rules/copilotRulesWriter';
import { cursorHooksWriter } from '../../../write/cursor-hooks/cursorHooksWriter';
import { cursorRulesWriter } from '../../../write/cursor-rules/cursorRulesWriter';
import { geminiSettingsWriter } from '../../../write/gemini-settings/geminiSettingsWriter';
import { ruleReferencesWriter } from '../../../write/rule-references/ruleReferencesWriter';
import { picksOf, type RuleProject } from '../../../write/utils/ruleGroupUtils';
import { type RuleFile } from '../../../write/utils/ruleTextUtils';

import { writeOf } from './generatedUtils';

interface RuleText {
  path: string;
  text: string;
}

const scriptsIn = (writes: readonly TreeWrite[], dir: string): string[] => {
  const path = posix.join(dir, 'package.json');

  return writes
    .filter((write) => {
      return write.path === path;
    })
    .flatMap(({ content }) => {
      const manifest = parsedAs(content, isShare);

      if (manifest === null) {
        return [];
      }

      const scripts = shareOf(manifest, 'scripts');

      return Object.keys(scripts);
    });
};

const dirOf = ({ dir }: RuleProject): string => {
  return dir;
};

const writtenBy = (writer: string, files: readonly RuleFile[]): TreeWrite[] => {
  return files
    .map(({ path, content }) => {
      return writeOf(path, content, `assemble/write/${writer}`);
    });
};

// What an agent reads, from the answers and the package.json files as they were written; nothing with no agent picked.
export const agentWritesOf = (
  projects: readonly RuleProject[],
  manager: PackageManager,
  ruleTexts: readonly RuleText[],
  writes: readonly TreeWrite[],
): TreeWrite[] => {
  const agents = projects
    .flatMap(({ answers }) => {
      return picksOf(answers, 'agents');
    });

  if (agents.length === 0) {
    const none: TreeWrite[] = [];

    return none;
  }

  const fragments = ruleTexts
    .map(({ path, text }) => {
      const entry: [string, string] = [path, text];

      return entry;
    });
  const scriptEntries = ['.', ...projects.map(dirOf)]
    .map((dir) => {
      const entry: [string, string[]] = [dir, scriptsIn(writes, dir)];

      return entry;
    });
  const scripts = new Map(scriptEntries);
  const fragmentTexts = new Map(fragments);
  const references = ruleReferencesWriter(projects, fragmentTexts);
  const agentsMd = agentsMdWriter({
    manager,
    projects,
    scripts,
  });
  const claudeMd = claudeMdWriter(projects);
  const copilotRules = copilotRulesWriter(projects, fragmentTexts);
  const cursorRules = cursorRulesWriter(projects, fragmentTexts);
  const antigravityRules = antigravityRulesWriter(projects, fragmentTexts);
  const claudeSettings = claudeSettingsWriter(projects);
  const codexMarketplace = codexMarketplaceWriter(projects);
  const codexHooks = codexHooksWriter(projects);
  const copilotHooks = copilotHooksWriter(projects);
  const cursorHooks = cursorHooksWriter(projects);
  const geminiSettings = geminiSettingsWriter(projects);
  const agentWrites = [
    ...writtenBy('rule-references', references),
    ...writtenBy('agents-md', agentsMd),
    ...writtenBy('claude-md', claudeMd),
    ...writtenBy('copilot-rules', copilotRules),
    ...writtenBy('cursor-rules', cursorRules),
    ...writtenBy('antigravity-rules', antigravityRules),
    ...writtenBy('claude-settings', claudeSettings),
    ...writtenBy('codex-marketplace', codexMarketplace),
    ...writtenBy('codex-hooks', codexHooks),
    ...writtenBy('copilot-hooks', copilotHooks),
    ...writtenBy('cursor-hooks', cursorHooks),
    ...writtenBy('gemini-settings', geminiSettings),
  ];

  return agentWrites;
};
