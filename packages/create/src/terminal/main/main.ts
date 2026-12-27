import {
  basename,
  join,
  resolve,
} from 'node:path';
import {
  cwd,
  stdin,
  stdout,
} from 'node:process';

import { unscopedName } from '@utils/nameUtils';
import { parsedAs } from '@utils/objectUtils';

import { CONFIG_PATH } from '@answers/constants';
import { isShare } from '@assemble/utils/shareUtils';
import { Refused } from '@choices/errors/refused/refusedError';
import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { manifestReader, type Question } from '@choices/read/manifest/manifestReader';
import { targetOf, targetsOf } from '@choices/utils/shellUtils';
import {
  entryExists,
  readIfPresent,
  TEMPLATES_ROOT,
} from '@disk';
import { nameAsk } from '@prompt/ask/name/nameAsk';
import { projectAsk } from '@prompt/ask/project/projectAsk';
import { projectsAsk } from '@prompt/ask/projects/projectsAsk';
import { type RawProject, type RawProjects } from '@resolve/types';

import { addRun } from '../add-run/addRun';
import {
  argumentError,
  type CliOptions,
  packageVersion,
  parseCliArgs,
  projectDirError,
  projectNameError,
  usage,
} from '../argv/argv';
import { defaultsPrompter } from '../defaults-prompter/defaultsPrompter';
import { hostOf } from '../host/host';
import { inquirerPrompter } from '../inquirer-prompter/inquirerPrompter';
import { printer } from '../printer/printer';
import { projectRun } from '../project-run/projectRun';
import { syncRun } from '../sync-run/syncRun';
import { type MainDeps } from '../types';

import {
  ALREADY_A_SINGLE,
  ALREADY_A_WORKSPACE,
  NOTHING_ANSWERED,
} from './constants';

const say = (message: string): void => {
  stdout.write(`${message}\n`);
};

// A project's own answers over the workspace's; with no --project the run is one unnamed project.
const rawProjectsOf = ({ answers, projects }: CliOptions): RawProjects => {
  const [first, ...rest] = projects
    .map((project) => {
      const raw: RawProject = {
        name: project.name,
        answered: {
          ...answers,
          ...project.answers,
        },
      };

      return raw;
    });

  if (first === undefined) {
    const unnamed: RawProjects = [{ answered: answers }];

    return unnamed;
  }

  const raws: RawProjects = [first, ...rest];

  return raws;
};

// Prompts run one after another, so only a run that asks nothing may answer its projects at once.
const flaggedProjects = async (options: CliOptions, questions: readonly Question[]): Promise<RawProjects> => {
  const defaulted = async (project: RawProject): Promise<RawProject> => {
    const answered = await projectAsk(defaultsPrompter, questions, project.answered);
    const filled: RawProject = {
      ...project,
      answered,
    };

    return filled;
  };

  const [first, ...rest] = rawProjectsOf(options);
  const filledFirst = await defaulted(first);
  const filledRest = await Promise.all(rest.map(defaulted));
  const projects: RawProjects = [filledFirst, ...filledRest];

  return projects;
};

// A record that does not read still marks a project linteljs wrote.
const writtenRefuse = async (directory: string): Promise<void> => {
  const configPath = join(directory, CONFIG_PATH);
  const isWritten = await entryExists(configPath);

  if (!isWritten) {
    return;
  }

  const text = await readIfPresent(configPath);
  const config = parsedAs(text, isShare);
  const written = config?.['layout'] === 'single' ? ALREADY_A_SINGLE : ALREADY_A_WORKSPACE;

  throw new Refused(`Nothing was written: ${directory} ${written}`);
};

export const main = async (argv: readonly string[], given: Partial<MainDeps> = {}): Promise<void> => {
  const deps: MainDeps = {
    prompter: inquirerPrompter,
    printer: printer(),
    cwd: cwd(),
    isTerminal: stdin.isTTY,
    ...given,
  };
  const questions = await manifestReader();
  const options = parseCliArgs(argv, questions);

  if (options.help) {
    const targets = targetsOf(questions);
    const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targets);
    const text = usage(questions, catalogOf);

    say(text);

    return;
  }

  if (options.version) {
    say(packageVersion());

    return;
  }

  const refusal = argumentError(options);

  if (refusal !== undefined) {
    throw new Refused(refusal);
  }

  if (options.command === 'sync' && options.add === undefined) {
    await syncRun(options.yes, questions, deps);

    return;
  }

  // Measured: four of seven agents piped `/dev/null` and silently took the default target.
  if (!options.yes && !deps.isTerminal) {
    throw new Refused(NOTHING_ANSWERED);
  }

  if (options.add !== undefined) {
    await addRun({
      ...options,
      name: options.add,
    }, questions, deps);

    return;
  }

  const host = await hostOf(deps.cwd);

  if (typeof host === 'string') {
    throw new Refused(host);
  }

  const isUnnamed = options.name === '' && !options.yes;
  const name = isUnnamed ? await nameAsk(deps.prompter, 'Project name', projectNameError) : options.name;
  const directory = resolve(deps.cwd, unscopedName(name));

  await writtenRefuse(directory);

  const directoryName = basename(directory);
  const projects = options.yes
    ? await flaggedProjects(options, questions)
    : await projectsAsk(deps.prompter, questions, (project, taken) => {
        return projectDirError(project, directoryName, taken);
      });
  const targets = projects
    .map(({ answered }) => {
      return targetOf(answered);
    });
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targets);

  await projectRun({
    raw: {
      directory,
      ...(name === '' ? {} : { workspaceName: name }),
      projects,
      host,
      install: options.install,
    },
    questions,
    catalogOf,
    isYes: options.yes,
  }, deps);
};
