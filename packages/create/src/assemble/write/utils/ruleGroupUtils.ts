import { isString } from 'es-toolkit';

import {
  type Agent,
  type HostedFramework,
  type TargetId,
} from '@config/vocabulary';

import { type Answered } from '@choices/read/manifest/manifestReader';

import { SHELL_RULES, STATE_RULES } from '../constants';

export interface RuleProject {
  name: string;
  dir: string;
  answers: Answered;
}

interface Rule {
  name: string;
  fragments: string[];
}

// One rule file, and every project it holds for.
export interface RuleGroup extends Rule {
  projects: RuleProject[];
}

const isShell = (target: string): target is TargetId => {
  return Object.hasOwn(SHELL_RULES, target);
};

const isHosted = (framework: string): framework is HostedFramework => {
  return Object.hasOwn(STATE_RULES, framework);
};

const shellRulesOf = ({ target }: Answered): (typeof SHELL_RULES)[TargetId] => {
  if (!isString(target) || !isShell(target)) {
    throw new TypeError(`no rules are written for the target ${String(target)}`);
  }

  return SHELL_RULES[target];
};

export const picksOf = (answers: Answered, key: keyof Answered): string[] => {
  const picked = answers[key];

  if (picked === undefined) {
    return [];
  }

  const picks = [picked].flat();

  return picks;
};

export const projectsWith = (projects: readonly RuleProject[], agent: Agent): RuleProject[] => {
  return projects
    .filter(({ answers }) => {
      return picksOf(answers, 'agents').includes(agent);
    });
};

// A single repo's project, which has no directory of its own.
export const isAtRoot = ({ dir }: RuleProject): boolean => {
  return dir === '.';
};

export const kindOf = (answers: Answered): 'package' | 'app' => {
  return shellRulesOf(answers).library ? 'package' : 'app';
};

const rulesOf = (answers: Answered): Rule[] => {
  const {
    label,
    library,
    state,
  } = shellRulesOf(answers);
  const hosted = picksOf(answers, 'hostedFramework')
    .filter(isHosted)
    .flatMap((framework) => {
      return STATE_RULES[framework];
    });
  const relaxed = answers.typeSafety === 'relaxed' ? ['type-standards.relaxed.md'] : [];
  const zod = picksOf(answers, 'libraries').includes('zod') ? ['type-standards-zod.md'] : [];
  const playwright = picksOf(answers, 'e2e').includes('playwright') ? ['testing-playwright.md'] : [];
  const maestro = picksOf(answers, 'e2e').includes('maestro') ? ['testing-maestro.md'] : [];
  const plain = [
    ...state,
    ...hosted,
    ...zod,
    ...playwright,
    ...maestro,
  ]
    .map((name) => {
      const rule: Rule = {
        name,
        fragments: [name],
      };

      return rule;
    });
  const rules: Rule[] = [
    {
      name: 'type-standards.md',
      fragments: ['type-standards.md', ...relaxed],
    },
    // Their text differs by framework, so each framework has a copy.
    {
      name: `repo-structure.${label}.md`,
      fragments: [`repo-structure.${label}.md`, ...(library ? [] : ['repo-structure.standard.md'])],
    },
    {
      name: `testing.${label}.md`,
      fragments: [`testing.${label}.md`, 'testing.standard.md'],
    },
    ...plain,
  ];

  return rules;
};

export const ruleGroupsOf = (projects: readonly RuleProject[]): RuleGroup[] => {
  const groups = new Map<string, RuleGroup>();

  for (const project of projects) {
    for (const rule of rulesOf(project.answers)) {
      const known = groups.get(rule.name);

      if (known === undefined) {
        groups.set(rule.name, {
          ...rule,
          projects: [project],
        });
      }
      else {
        known.projects.push(project);
      }
    }
  }

  const grouped = [...groups.values()];

  return grouped;
};
