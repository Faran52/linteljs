import { posix } from 'node:path';

import { type PackageManager } from '@config/types';

import { parsedAs } from '@utils/objectUtils';

import { type TreeWrite } from '../../../../verify/constants';
import { isShare, shareOf } from '../../../utils/shareUtils';
import { agentsMdWriter } from '../../../write/agents-md/agentsMdWriter';
import { claudeMdWriter } from '../../../write/claude-md/claudeMdWriter';
import { ruleReferencesWriter } from '../../../write/rule-references/ruleReferencesWriter';
import { picksOf, type RuleProject } from '../../../write/utils/ruleGroupUtils';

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

// What an agent reads, from the answers and the package.json files as they were written; nothing with no agent picked.
export const agentWritesOf = (
  project: RuleProject,
  manager: PackageManager,
  ruleTexts: readonly RuleText[],
  writes: readonly TreeWrite[],
): TreeWrite[] => {
  if (picksOf(project.answers, 'agents').length === 0) {
    const none: TreeWrite[] = [];

    return none;
  }

  const fragments = ruleTexts
    .map(({ path, text }) => {
      const entry: [string, string] = [path, text];

      return entry;
    });
  const scripts = new Map([
    ['.', scriptsIn(writes, '.')],
    [project.dir, scriptsIn(writes, project.dir)],
  ]);
  const fragmentTexts = new Map(fragments);
  const references = ruleReferencesWriter([project], fragmentTexts)
    .map(({ path, content }) => {
      return writeOf(path, content, 'assemble/write/rule-references');
    });
  const agentsMd = agentsMdWriter({
    manager,
    projects: [project],
    scripts,
  })
    .map(({ path, content }) => {
      return writeOf(path, content, 'assemble/write/agents-md');
    });
  const claudeMd = claudeMdWriter([project])
    .map(({ path, content }) => {
      return writeOf(path, content, 'assemble/write/claude-md');
    });
  const agentWrites = [
    ...references,
    ...agentsMd,
    ...claudeMd,
  ];

  return agentWrites;
};
