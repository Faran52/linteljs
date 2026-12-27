import { posix } from 'node:path';

import { partition } from 'es-toolkit';

import { RUN_PREFIX } from '@config/constants';
import { type PackageManager } from '@config/types';

import { REFERENCES_DIR } from '../rule-references/constants';
import {
  isAtRoot,
  kindOf,
  picksOf,
  ruleGroupsOf,
  type RuleProject,
} from '../utils/ruleGroupUtils';

import {
  BLOCK_BEGIN,
  BLOCK_END,
  BLOCK_NOTE,
  EVERY_PROJECT,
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

const instructionsOf = (facts: AgentsMdFacts, isSingle: boolean): string => {
  const agents = facts.projects
    .flatMap(({ answers }) => {
      return picksOf(answers, 'agents');
    });
  const every = isSingle ? '' : EVERY_PROJECT;

  return INSTRUCTIONS
    .filter(({
      script,
      agent,
      monorepo,
    }) => {
      const picked = agent === undefined || agents.includes(agent);
      const misplaced = monorepo === true && isSingle;

      return picked && !misplaced && (script === undefined || hasScript(facts, '.', script));
    })
    .map(({ text }) => {
      return text
        .replaceAll('{run}', RUN_PREFIX[facts.manager])
        .replace('{every}', every);
    })
    .join('\n');
};

const projectLineOf = ({ dir, answers }: RuleProject): string => {
  return `- \`${dir}\` - ${kindOf(answers)}, ${String(answers.target)}`;
};

const projectFactsOf = (facts: AgentsMdFacts, project: RuleProject): string => {
  const { dir, answers } = project;
  const isSingle = isAtRoot(project);
  const check = `${RUN_PREFIX[facts.manager]} check`;
  const checks = !isSingle && hasScript(facts, dir, 'check')
    ? [`- \`${check}\` run here checks this project alone; before a commit, run it at the repository root.`]
    : [];
  const rules = ruleGroupsOf(facts.projects)
    .filter(({ projects }) => {
      return projects
        .some((ruled) => {
          return ruled.dir === dir;
        });
    })
    .map(({ name }) => {
      return `  - \`${name}\``;
    });
  const place = isSingle ? 'at the repository root' : `in \`${dir}\``;
  const lines = [
    `- Kind: ${kindOf(answers)} on ${String(answers.target)}, ${place}.`,
    ...checks,
    `- Its rule files, in \`${REFERENCES_DIR}/\` at the repository root:`,
    ...rules,
  ];

  return lines.join('\n');
};

// The root's instructions, and each project's facts beside its package.json, in one file where both sit at the root.
export const agentsMdWriter = (facts: AgentsMdFacts): AgentsMd[] => {
  const [atRoot, apart] = partition(facts.projects, isAtRoot);
  const isSingle = apart.length === 0;
  const rootFacts = atRoot
    .map((project) => {
      return projectFactsOf(facts, project);
    });
  const listed = [
    '## Projects',
    'Each has its own `AGENTS.md` naming its rule files.',
    apart
      .map(projectLineOf)
      .join('\n'),
  ];
  const root = blockOf('AGENTS.md', [
    '# LintelJS project',
    instructionsOf(facts, isSingle),
    ...rootFacts,
    ...(isSingle ? [] : listed),
  ]);
  const own = apart
    .map((project) => {
      const path = posix.join(project.dir, 'AGENTS.md');

      return blockOf(path, [`# ${project.name}`, projectFactsOf(facts, project)]);
    });
  const files = [root, ...own];

  return files;
};
