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

export const kindOf = (answers: Answered): 'package' | 'app' => {
  return shellRulesOf(answers).library ? 'package' : 'app';
};

const rulesOf = (answers: Answered, monorepo: boolean): Rule[] => {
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
  const plain = [
    ...state,
    ...hosted,
    ...zod,
    ...playwright,
  ]
    .map((name) => {
      const rule: Rule = {
        name,
        fragments: [name],
      };

      return rule;
    });
  // Their text differs by framework, so a monorepo keeps a copy each, and one project has the name it keeps at two.
  const suffix = monorepo ? `.${label}` : '';
  const rules: Rule[] = [
    {
      name: 'type-standards.md',
      fragments: ['type-standards.md', ...relaxed],
    },
    {
      name: `repo-structure${suffix}.md`,
      fragments: [`repo-structure.${label}.md`, ...(library ? [] : ['repo-structure.standard.md'])],
    },
    {
      name: `testing${suffix}.md`,
      fragments: [`testing.${label}.md`, 'testing.standard.md'],
    },
    ...plain,
  ];

  return rules;
};

export const ruleGroupsOf = (projects: readonly RuleProject[]): RuleGroup[] => {
  const groups = new Map<string, RuleGroup>();

  for (const project of projects) {
    for (const rule of rulesOf(project.answers, project.dir !== '.')) {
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
