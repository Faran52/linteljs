import { parseArgs } from 'node:util';

import { MAX_PROJECTS } from '@config/constants';

import { type Answered, type Question } from '@choices/read/manifest/manifestReader';

import packageJson from '../../../package.json' with { type: 'json' };

import {
  CLI_OPTIONS,
  PACKAGE_NAME_RULE,
  PROJECT_DIR_NAME_RULE,
  PROJECT_NAME_RULE,
  PROJECT_NEEDS_MONOREPO,
  USAGE_HEAD,
  USAGE_TAIL,
} from './constants';
import {
  answerOptions,
  type ProjectFlags,
  walkedAnswers,
} from './utils/answerUtils';
import { isValidProjectDirName, isValidProjectName } from './utils/projectNameUtils';
import { answerUsage } from './utils/usageUtils';

export interface CliOptions {
  name: string;
  // With `projects`, the workspace answers alone.
  answers: Answered;
  projects: ProjectFlags[];
  strayFlags: string[];
  add?: string;
  // Kept rather than thrown on, so every argv problem is reported the same way.
  unexpectedArguments: string[];
  yes: boolean;
  install: boolean;
  help: boolean;
  version: boolean;
}

// Throws on an unknown flag or a string flag with no value.
export const parseCliArgs = (argv: readonly string[], questions: readonly Question[]): CliOptions => {
  const {
    values,
    positionals,
    tokens,
  } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: {
      ...CLI_OPTIONS,
      ...answerOptions(questions),
    },
    tokens: true,
  });
  const {
    answers,
    projects,
    strays,
  } = walkedAnswers(tokens, questions);
  const answered = Object.keys(answers).length > 0;
  const [name = '', ...unexpectedArguments] = positionals;

  const options: CliOptions = {
    name,
    answers,
    projects,
    strayFlags: strays,
    ...(values.add === undefined ? {} : { add: values.add }),
    unexpectedArguments,
    yes: values.yes || answered,
    install: !values['no-install'],
    help: values.help,
    version: values.version,
  };

  return options;
};

// A directory name was never chosen as a package name.
const projectNameError = (name: string): string | undefined => {
  if (name === '' || isValidProjectName(name)) {
    return undefined;
  }

  return `Project name must be ${PROJECT_NAME_RULE}.`;
};

export const projectDirError = (
  name: string,
  workspaceName: string,
  taken: readonly string[],
): string | undefined => {
  return isValidProjectDirName(name, workspaceName, taken)
    ? undefined
    : `Project name ${name} must be ${PROJECT_DIR_NAME_RULE}.`;
};

// The name becomes a path under apps/ or packages/, so nothing that could leave it gets that far.
const addError = (add: string | undefined): string | undefined => {
  if (add === undefined) {
    return undefined;
  }

  const isPackageName = isValidProjectName(add) && !add.startsWith('@');

  return isPackageName ? projectDirError(add, '', []) : `Package name must be ${PACKAGE_NAME_RULE}.`;
};

const projectsError = (options: CliOptions): string | undefined => {
  const { projects, strayFlags } = options;

  if (strayFlags.length > 0) {
    return `${strayFlags.join(', ')} before the first --project: a project's flags follow its --project.`;
  }

  if (projects.length > 0 && options.answers.layout !== 'monorepo') {
    return PROJECT_NEEDS_MONOREPO;
  }

  if (projects.length > MAX_PROJECTS) {
    return `A monorepo holds 1 to ${String(MAX_PROJECTS)} projects, not ${String(projects.length)}.`;
  }

  const names = projects
    .map((project) => {
      return project.name;
    });

  return names
    .map((name, index) => {
      const taken = names.slice(0, index);

      return projectDirError(name, options.name, taken);
    })
    .find((error) => {
      return error !== undefined;
    });
};

export const argumentError = (options: CliOptions): string | undefined => {
  const { unexpectedArguments } = options;

  if (unexpectedArguments.length > 0) {
    const plural = unexpectedArguments.length === 1 ? '' : 's';

    return `Unexpected argument${plural}: ${unexpectedArguments.join(', ')}`;
  }

  return projectsError(options) ?? addError(options.add) ?? projectNameError(options.name);
};

export const usage = (questions: readonly Question[]): string => {
  return `${USAGE_HEAD}${answerUsage(questions)}${USAGE_TAIL}`;
};

export const packageVersion = (): string => {
  return packageJson.version;
};
