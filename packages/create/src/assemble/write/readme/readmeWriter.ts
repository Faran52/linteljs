import { partition } from 'es-toolkit';

import { NODE_FLOOR, RUN_PREFIX } from '@config/constants';
import { type PackageManager } from '@config/types';

import { keysOf } from '@utils/objectUtils';

import { SYNC_COMMAND } from '../linteljs-record/constants';
import { REFERENCES_DIR } from '../rule-references/constants';
import {
  isAtRoot,
  picksOf,
  type RuleProject,
} from '../utils/ruleGroupUtils';

import {
  AGENT_HOOKS,
  AGENT_SECTIONS,
  DEV_SCRIPTS,
  E2E,
  EXEC_PREFIX,
  FILTERED,
  GIT_HOOKS,
  LINT_CONFIG,
  NATIVE_BUILDS,
  NATIVE_E2E,
  ROOT_NOTE,
  ROOT_ROWS,
  RULES,
  SCRIPT_ROWS,
  SYNC_ALONE,
  SYNC_WITH_AGENTS,
  TABLE_HEAD,
} from './constants';

type Scripts = Readonly<Record<string, string>>;

export interface ReadmeProject extends RuleProject {
  // What a manager's command calls the project.
  packageName: string;
  // The target as the framework question lists it.
  label: string;
  scripts: Scripts;
}

export interface ReadmeFacts {
  name: string;
  manager: PackageManager;
  // The root package.json's.
  scripts: Scripts;
  projects: readonly ReadmeProject[];
}

type CommandOf = (script: string) => string;

const rowOf = (what: string, command: string): string => {
  return `| ${what} | ${command} |`;
};

// A row for each script there is.
const presentRowsOf = (
  listed: readonly (readonly [string, string])[],
  scripts: Scripts,
  commandOf: CommandOf,
): string[] => {
  return listed
    .filter(([, script]) => {
      return Object.hasOwn(scripts, script);
    })
    .map(([what, script]) => {
      return rowOf(what, `\`${commandOf(script)}\``);
    });
};

const projectRowsOf = (scripts: Scripts, commandOf: CommandOf): string[] => {
  const rows = presentRowsOf(SCRIPT_ROWS, scripts, commandOf);
  const dev = DEV_SCRIPTS
    .filter((script) => {
      return Object.hasOwn(scripts, script);
    })
    .slice(0, 1)
    .map((script) => {
      return rowOf('dev server', `\`${commandOf(script)}\``);
    });
  const lint = `\`${commandOf('lint:fix')}\`, then \`${commandOf('lint')}\``;
  const all = [
    ...dev,
    rowOf('lint', lint),
    ...rows,
  ];

  return all;
};

const runOf = (manager: PackageManager): CommandOf => {
  return (script) => {
    return `${RUN_PREFIX[manager]} ${script}`;
  };
};

const gateRowOf = (manager: PackageManager): string => {
  return rowOf('full gate', `\`${runOf(manager)('check')}\``);
};

const tableOf = (rows: readonly string[]): string => {
  const lines = [TABLE_HEAD, ...rows];

  return lines.join('\n');
};

const projectSectionOf = (manager: PackageManager, project: ReadmeProject): string => {
  const {
    name,
    packageName,
    dir,
    label,
    scripts,
  } = project;
  const rows = projectRowsOf(scripts, (script) => {
    return FILTERED[manager]
      .replace('{name}', packageName)
      .replace('{script}', script);
  });

  return `### ${name}\n\n${label}, in \`${dir}/\`.\n\n${tableOf(rows)}`;
};

const chainOf = ({ scripts, projects }: ReadmeFacts): string[] => {
  const { check } = scripts;

  if (check === undefined) {
    const none: string[] = [];

    return none;
  }

  const isCovered = projects
    .every((project) => {
      return Object.hasOwn(project.scripts, 'test:coverage');
    });
  const passes = isCovered
    ? 'It passes on a new project, and coverage thresholds are 100%.'
    : 'It passes on a new project.';

  const chain = [`\`check\` runs \`${check}\`. ${passes}\n\`package.json\` lists every other script.`];

  return chain;
};

const commandsOf = (facts: ReadmeFacts): string[] => {
  const {
    manager,
    scripts,
    projects,
  } = facts;
  const run = runOf(manager);
  const [atRoot, apart] = partition(projects, isAtRoot);
  const own = atRoot
    .flatMap((project) => {
      return projectRowsOf(project.scripts, run);
    });
  const rows = atRoot.length === 0 ? presentRowsOf(ROOT_ROWS, scripts, run) : own;
  const chain = chainOf(facts);
  const sections = apart
    .map((project) => {
      return projectSectionOf(manager, project);
    });
  const commands = [
    '## Commands',
    tableOf([gateRowOf(manager), ...rows]),
    ...chain,
    ...(apart.length === 0 ? [] : [ROOT_NOTE]),
    ...sections,
  ];

  return commands;
};

// Each command runs in the project's own directory.
const commandSectionOf = (
  { manager, projects }: ReadmeFacts,
  title: string,
  body: string,
  isTold: (project: ReadmeProject) => boolean,
): string[] => {
  const told = projects.filter(isTold);

  if (told.length === 0) {
    const none: string[] = [];

    return none;
  }

  const dirs = told
    .filter((project) => {
      return !isAtRoot(project);
    })
    .map(({ dir }) => {
      return `\`${dir}/\``;
    });
  const from = dirs.length === 0 ? '' : `In ${dirs.join(' or ')}, `;
  const text = body
    .replace('{from}', from)
    .replaceAll('{run}', RUN_PREFIX[manager])
    .replaceAll('{exec}', EXEC_PREFIX[manager]);
  const section = [`## ${title}`, text];

  return section;
};

const nativeOf = (facts: ReadmeFacts): string[] => {
  return commandSectionOf(facts, 'Native builds', NATIVE_BUILDS, ({ answers }) => {
    return answers.target === 'expo';
  });
};

const e2eOf = (facts: ReadmeFacts): string[] => {
  return commandSectionOf(facts, 'End-to-end tests', E2E, ({ answers }) => {
    return answers.e2e === 'playwright';
  });
};

const nativeE2eOf = (facts: ReadmeFacts): string[] => {
  return commandSectionOf(facts, 'End-to-end tests on a device', NATIVE_E2E, ({ answers }) => {
    return answers.e2e === 'maestro';
  });
};

const standardOf = (manager: PackageManager, agents: readonly string[]): string[] => {
  const sync = agents.length === 0 ? SYNC_ALONE : SYNC_WITH_AGENTS;
  const rules = agents.length === 0 ? [] : [RULES.replace('{references}', REFERENCES_DIR)];
  const lines = [
    LINT_CONFIG,
    ...rules,
    sync.replace('{sync}', SYNC_COMMAND[manager]),
  ];
  const standard = ['## Where the standard lives', lines.join('\n')];

  return standard;
};

const gitHooksOf = ({ manager, projects }: ReadmeFacts): string[] => {
  const isStyled = projects
    .some(({ scripts }) => {
      return Object.hasOwn(scripts, 'lint:css');
    });
  const stylelint = isStyled ? ', `stylelint --fix`' : '';
  const staged = `\`scripts/checkBannedPatterns.ts\`, \`eslint --fix\`${stylelint} and a typecheck`;
  const text = GIT_HOOKS
    .replace('{install}', `${manager} install`)
    .replace('{staged}', staged);
  const gitHooks = ['## Git hooks', text];

  return gitHooks;
};

const agentsOf = (manager: PackageManager, agents: readonly string[]): string[] => {
  const picked = keysOf(AGENT_SECTIONS)
    .filter((agent) => {
      return agents.includes(agent);
    });

  if (picked.length === 0) {
    const none: string[] = [];

    return none;
  }

  const isHooked = picked
    .some((agent) => {
      return agent !== 'antigravity';
    });
  const hooks = isHooked ? [AGENT_HOOKS] : [];
  const check = runOf(manager)('check');
  const sections = picked
    .map((agent) => {
      return AGENT_SECTIONS[agent].replace('{check}', check);
    });
  const all = [
    '## Agents',
    ...hooks,
    ...sections,
  ];

  return all;
};

// One for the workspace, at its root.
export const readmeWriter = (facts: ReadmeFacts): string => {
  const {
    name,
    manager,
    projects,
  } = facts;
  const agents = projects
    .flatMap(({ answers }) => {
      return picksOf(answers, 'agents');
    });
  const [kind = 'A monorepo'] = projects
    .filter(isAtRoot)
    .flatMap(({ answers }) => {
      return picksOf(answers, 'target');
    })
    .map((target) => {
      return `A single \`${target}\` package`;
    });
  const node = `Needs Node ${NODE_FLOOR} or newer.`;
  const commands = commandsOf(facts);
  const native = nativeOf(facts);
  const e2e = e2eOf(facts);
  const nativeE2e = nativeE2eOf(facts);
  const standard = standardOf(manager, agents);
  const gitHooks = gitHooksOf(facts);
  const agentHooks = agentsOf(manager, agents);
  const sections = [
    `# ${name}`,
    `${kind}, created with [linteljs](https://www.npmjs.com/package/@linteljs/create). ${node}`,
    ...commands,
    ...native,
    ...e2e,
    ...nativeE2e,
    ...standard,
    ...gitHooks,
    ...agentHooks,
  ];

  return `${sections.join('\n\n')}\n`;
};
