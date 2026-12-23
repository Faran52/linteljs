import { resolve } from 'node:path';
import {
  cwd,
  stdin,
  stdout,
} from 'node:process';

import { stepsRun } from '@apply/run/steps/stepsRun';
import { changesWrite } from '@apply/write/changes/changesWrite';
import { treeBuild } from '@assemble/build/tree/treeBuild';
import { Refused } from '@choices/errors/refused/refusedError';
import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { type Answered, manifestReader } from '@choices/read/manifest/manifestReader';
import { configRecord } from '@choices/record/config/configRecord';
import { shellOffersOf } from '@choices/utils/shellUtils';
import { freeBackup, TEMPLATES_ROOT } from '@disk';
import { questionsAsk } from '@prompt/ask/questions/questionsAsk';
import { worldReader } from '@reconcile/read/world/worldReader';
import { changesRun } from '@reconcile/run/changes/changesRun';
import { type Change } from '@reconcile/types';
import { planResolve } from '@resolve/plan/planResolve';
import { type RawProject, type RawProjects } from '@resolve/types';

import { checksRun } from '../../verify/run/checks/checksRun';
import {
  argumentError,
  type CliOptions,
  packageVersion,
  parseCliArgs,
  usage,
} from '../argv/argv';
import { confirm } from '../confirm/confirm';
import { defaultsPrompter } from '../defaults-prompter/defaultsPrompter';
import { hostOf } from '../host/host';
import { inquirerPrompter } from '../inquirer-prompter/inquirerPrompter';
import { type Printer, printer } from '../printer/printer';
import { type Prompter } from '../types';

import {
  ADD_REFUSAL,
  NO_SHELL,
  NOTHING_ANSWERED,
} from './constants';

export interface MainDeps {
  prompter: Prompter;
  printer: Printer;
  cwd: string;
  isTerminal: boolean;
}

const say = (message: string): void => {
  stdout.write(`${message}\n`);
};

const staged = async <T>(sink: Printer, label: string, run: () => Promise<T>): Promise<T> => {
  const started = performance.now();

  sink.stage(label);

  const done = await run();

  sink.stageDone(label, performance.now() - started);

  return done;
};

// A sync predicate for changesWrite, so every conflict is asked before the first write.
const approvalOf = async (
  changes: readonly Change[],
  root: string,
  prompter: Prompter,
  isYes: boolean,
): Promise<(path: string) => boolean> => {
  const conflicts = changes
    .filter((change) => {
      return change.kind === 'conflict';
    });

  if (isYes || conflicts.length === 0) {
    return () => {
      return true;
    };
  }

  const replaced = new Set<string>();

  for (const { path } of conflicts) {
    const backup = await freeBackup(root, path);
    const isReplaced = await confirm(prompter, `Replace ${path}? The current file is kept as ${backup}.`);

    if (isReplaced) {
      replaced.add(path);
    }
  }

  return (path) => {
    return replaced.has(path);
  };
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

const eachAnswered = async (
  projects: RawProjects,
  ask: (answered: Answered) => Promise<Answered>,
): Promise<RawProjects> => {
  const askedOf = async (project: RawProject): Promise<RawProject> => {
    const answered = await ask(project.answered);
    const asked: RawProject = {
      ...project,
      answered,
    };

    return asked;
  };

  const [first, ...rest] = projects;
  const askedFirst = await askedOf(first);
  const askedRest = await Promise.all(rest.map(askedOf));

  const asked: RawProjects = [askedFirst, ...askedRest];

  return asked;
};

const targetOf = ({ target }: Answered): string => {
  if (typeof target !== 'string') {
    throw new Refused('--target names one shell');
  }

  return target;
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
    say(usage(questions));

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

  if (options.add !== undefined) {
    throw new Refused(ADD_REFUSAL);
  }

  // Measured: four of seven agents piped `/dev/null` and silently took the default target.
  if (!options.yes && !deps.isTerminal) {
    throw new Refused(NOTHING_ANSWERED);
  }

  const host = await hostOf(deps.cwd);

  if (typeof host === 'string') {
    throw new Refused(host);
  }

  const prompter = options.yes ? defaultsPrompter : deps.prompter;
  const targetQuestions = questions
    .filter((question) => {
      return question.key === 'target';
    });
  const raws = rawProjectsOf(options);
  const targeted = await eachAnswered(raws, async (answered) => {
    return await questionsAsk(prompter, targetQuestions, NO_SHELL, answered);
  });
  const targets = targeted
    .map(({ answered }) => {
      return targetOf(answered);
    });
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, targets);
  const projects = await eachAnswered(targeted, async (answered) => {
    const target = targetOf(answered);
    const catalog = catalogOf(target);

    return await questionsAsk(prompter, questions, catalog, answered);
  });
  const directory = resolve(deps.cwd, options.name);
  const sink = deps.printer;

  const { plan, tree } = await staged(sink, 'Plan', async () => {
    const resolved = planResolve({
      directory,
      projects,
      host,
      install: options.install,
    }, questions, catalogOf);
    const record = configRecord(resolved, (recorded) => {
      const catalog = catalogOf(recorded);

      return shellOffersOf(questions, catalog);
    });
    const built = await treeBuild(TEMPLATES_ROOT, questions, resolved, record);
    const planned = {
      plan: resolved,
      tree: built,
    };

    return planned;
  });

  const findings = checksRun(tree);

  if (findings.length > 0) {
    for (const finding of findings) {
      sink.notice(`${finding.check} ${finding.path}: ${finding.detail}`);
    }

    throw new Error(`The planned tree failed ${String(findings.length)} check(s): nothing was written.`);
  }

  const world = await worldReader(tree, directory);
  const changes = changesRun(tree, world);
  const approved = await approvalOf(changes, directory, deps.prompter, options.yes);

  await staged(sink, 'Write', async () => {
    await changesWrite(changes, directory, approved, sink.notice);
  });

  await staged(sink, 'Steps', async () => {
    await stepsRun({
      cwd: directory,
      plan,
      tree,
      output: sink.output,
      onNotice: sink.notice,
    });
  });
};
