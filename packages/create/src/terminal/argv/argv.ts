import { parseArgs } from 'node:util';

import { MAX_PROJECTS } from '@config/constants';

import { type CatalogOf } from '@choices/read/catalogs/catalogsReader';
import { type Answered, type Question } from '@choices/read/manifest/manifestReader';

import packageJson from '../../../package.json' with { type: 'json' };

import {
  ADD_BESIDE_PROJECT,
  CLI_OPTIONS,
  EXISTING_BESIDE_ADD,
  EXISTING_BESIDE_SYNC,
  EXISTING_LAYOUT,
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
import {
  isDirectoryName,
  isValidProjectDirName,
  isValidProjectName,
} from './utils/projectNameUtils';
import { answerUsage } from './utils/usageUtils';

export interface CliOptions {
  command: 'create' | 'sync';
  name: string;
  // With `projects`, the workspace answers alone.
  answers: Answered;
  projects: ProjectFlags[];
  strayFlags: string[];
  existing: boolean;
  add?: string;
  // The workspace answer flags given, which an --add takes from the config.
  workspaceFlags: string[];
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
  const [first = '', ...unexpectedArguments] = positionals;
  const command = first === 'sync' ? 'sync' : 'create';
  const isBareSync = command === 'sync' && values.add === undefined;
  const workspaceFlags = questions
    .filter(({ key, scope }) => {
      return scope === 'workspace' && Object.hasOwn(answers, key);
    })
    .map(({ flag }) => {
      return `--${flag}`;
    });

  const options: CliOptions = {
    command,
    name: command === 'sync' ? '' : first,
    answers,
    projects,
    strayFlags: strays,
    existing: values.existing,
    ...(values.add === undefined ? {} : { add: values.add }),
    workspaceFlags,
    unexpectedArguments,
    // An answer flag answers no step of a bare sync, so it must not stand in for the confirmation.
    yes: values.yes || (answered && !isBareSync),
    install: !values['no-install'],
    help: values.help,
    version: values.version,
  };

  return options;
};

// A directory name was never chosen as a package name.
export const projectNameError = (name: string): string | undefined => {
  return isValidProjectName(name) ? undefined : `Project name must be ${PROJECT_NAME_RULE}.`;
};

const directoryNameError = (name: string): string => {
  return `Project name ${name} must be ${PROJECT_DIR_NAME_RULE}.`;
};

export const projectDirError = (
  name: string,
  workspaceName: string,
  taken: readonly string[],
): string | undefined => {
  return isValidProjectDirName(name, workspaceName, taken)
    ? undefined
    : directoryNameError(name);
};

// The name becomes a path under apps/ or packages/, so nothing that could leave it gets that far.
const addNameError = (add: string): string | undefined => {
  const isPackageName = isValidProjectName(add) && !add.startsWith('@');

  if (!isPackageName) {
    return `Package name must be ${PACKAGE_NAME_RULE}.`;
  }

  return isDirectoryName(add) ? undefined : directoryNameError(add);
};

const addError = ({
  add,
  name,
  projects,
  workspaceFlags,
}: CliOptions): string | undefined => {
  if (add === undefined) {
    return undefined;
  }

  if (projects.length > 0) {
    return ADD_BESIDE_PROJECT;
  }

  if (name !== '') {
    return `--add runs in the workspace root and takes no other name: ${name}`;
  }

  if (workspaceFlags.length > 0) {
    return `${workspaceFlags.join(', ')} beside --add: linteljs.config.json records the workspace's answers.`;
  }

  return addNameError(add);
};

const existingError = ({
  command,
  existing,
  add,
  name,
  answers,
}: CliOptions): string | undefined => {
  if (!existing) {
    return undefined;
  }

  if (command === 'sync') {
    return EXISTING_BESIDE_SYNC;
  }

  if (add !== undefined) {
    return EXISTING_BESIDE_ADD;
  }

  if (answers.layout === 'monorepo') {
    return EXISTING_LAYOUT;
  }

  return name === '' ? undefined : `--existing runs in this directory and takes no name: ${name}`;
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

  const nameError = options.name === '' ? undefined : projectNameError(options.name);

  return existingError(options) ?? addError(options) ?? projectsError(options) ?? nameError;
};

export const usage = (questions: readonly Question[], catalogOf: CatalogOf): string => {
  return `${USAGE_HEAD}${answerUsage(questions, catalogOf)}${USAGE_TAIL}`;
};

export const packageVersion = (): string => {
  return packageJson.version;
};
