import { posix } from 'node:path';

import { RUN_PREFIX } from '@config/constants';
import { type PackageManager } from '@config/types';

import { REFERENCES_DIR } from '../rule-references/constants';
import {
  kindOf,
  picksOf,
  ruleGroupsOf,
  type RuleProject,
} from '../utils/ruleGroupUtils';

import {
  BLOCK_BEGIN,
  BLOCK_END,
  BLOCK_NOTE,
  INSTRUCTIONS,
} from './constants';

export interface AgentsMdFacts {
  manager: PackageManager;
  projects: readonly RuleProject[];
  // The script names of each package.json, by its directory.
  scripts: ReadonlyMap<string, readonly string[]>;
}

export interface AgentsMd {
  path: string;
  content: string;
}

const blockOf = (path: string, sections: readonly string[]): AgentsMd => {
  const body = sections.join('\n\n');
  const file: AgentsMd = {
    path,
    content: `${BLOCK_BEGIN}\n${BLOCK_NOTE}\n\n${body}\n${BLOCK_END}\n`,
  };

  return file;
};

const hasScript = ({ scripts }: AgentsMdFacts, dir: string, script: string): boolean => {
  return scripts
    .get(dir)
    ?.includes(script) === true;
};

const instructionsOf = (facts: AgentsMdFacts): string => {
  const agents = facts.projects
    .flatMap(({ answers }) => {
      return picksOf(answers, 'agents');
    });

  return INSTRUCTIONS
    .filter(({ script, agent }) => {
      const picked = agent === undefined || agents.includes(agent);

      return picked && (script === undefined || hasScript(facts, '.', script));
    })
    .map(({ text }) => {
      return text.replaceAll('{run}', RUN_PREFIX[facts.manager]);
    })
    .join('\n');
};

const projectLineOf = ({ dir, answers }: RuleProject): string => {
  return `- \`${dir}\` - ${kindOf(answers)}, ${String(answers.target)}`;
};

const projectFactsOf = (facts: AgentsMdFacts, { dir, answers }: RuleProject): string => {
  const check = `${RUN_PREFIX[facts.manager]} check`;
  const checks = hasScript(facts, dir, 'check')
    ? [`- \`${check}\` run here checks this project alone; run at the repository root, every project.`]
    : [];
  const rules = ruleGroupsOf(facts.projects)
    .filter(({ projects }) => {
      return projects
        .some((project) => {
          return project.dir === dir;
        });
    })
    .map(({ name }) => {
      return `  - \`${name}\``;
    });
  const lines = [
    `- Kind: ${kindOf(answers)} on ${String(answers.target)}, in \`${dir}\`.`,
    ...checks,
    `- Its rule files, in \`${REFERENCES_DIR}/\` at the repository root:`,
    ...rules,
  ];

  return lines.join('\n');
};

// The root's instructions, and in a monorepo each project's facts beside its package.json.
export const agentsMdWriter = (facts: AgentsMdFacts): AgentsMd[] => {
  const instructions = ['# LintelJS project', instructionsOf(facts)];
  const inMonorepo = facts.projects
    .filter(({ dir }) => {
      return dir !== '.';
    });

  if (inMonorepo.length === 0) {
    const single = [blockOf('AGENTS.md', instructions)];

    return single;
  }

  const projectLines = inMonorepo.map(projectLineOf);
  const root = blockOf('AGENTS.md', [
    ...instructions,
    '## Projects',
    'Each has its own `AGENTS.md` naming its rule files.',
    projectLines.join('\n'),
  ]);
  const own = inMonorepo
    .map((project) => {
      const path = posix.join(project.dir, 'AGENTS.md');

      return blockOf(path, [`# ${project.name}`, projectFactsOf(facts, project)]);
    });
  const files = [root, ...own];

  return files;
};
