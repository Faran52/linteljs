import { basename, join } from 'node:path';

import { isString } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';
import { projectNameOf } from '@utils/nameUtils';
import { parsedAs } from '@utils/objectUtils';

import { CONFIG_PATH } from '@answers/constants';
import { isShare } from '@assemble/utils/shareUtils';
import { Refused } from '@choices/errors/refused/refusedError';
import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import { targetOf } from '@choices/utils/shellUtils';
import {
  entryExists,
  readIfPresent,
  TEMPLATES_ROOT,
} from '@disk';
import { projectAsk } from '@prompt/ask/project/projectAsk';
import { buildConfigsReader } from '@reconcile/read/build-configs/buildConfigsReader';
import { compiledReader } from '@reconcile/read/compiled/compiledReader';
import { lintConfigsReader } from '@reconcile/read/lint-configs/lintConfigsReader';
import { tsconfigsReader } from '@reconcile/read/tsconfigs/tsconfigsReader';
import { emptyGatesOf, sourceRun } from '@reconcile/run/source/sourceRun';
import { standardRun } from '@reconcile/run/standard/standardRun';
import { tsconfigRun } from '@reconcile/run/tsconfig/tsconfigRun';
import { typescriptPinsRun } from '@reconcile/run/typescript-pins/typescriptPinsRun';
import { type Change, type World } from '@reconcile/types';
import { catalogsIn, heldRangeOf } from '@reconcile/utils/catalogUtils';
import { sourcesOf } from '@reconcile/utils/sourceUtils';
import { type RawAnswers } from '@resolve/types';

import { isValidProjectName } from '../argv/utils/projectNameUtils';
import { confirm } from '../confirm/confirm';
import { PNPM_SETTINGS, TYPESCRIPT } from '../constants';
import { defaultsPrompter } from '../defaults-prompter/defaultsPrompter';
import { hostOf } from '../host/host';
import { type Planning } from '../project-plan/projectPlan';
import { type Outline, projectRun } from '../project-run/projectRun';
import { type MainDeps } from '../types';
import { uncataloguedOf } from '../utils/heldCatalogUtils';
import { manifestNoticesOf } from '../utils/manifestNoticeUtils';
import { manifestIn, packagesIn } from '../utils/manifestUtils';
import { recordedRawOf, recordedRead } from '../utils/recordedUtils';
import { releaseAgeNoticesOf } from '../utils/releaseAgeUtils';
import {
  askedMovesOf,
  type ChangesTaking,
  isRefusedTypescript,
  requiredNoticesOf,
  requiredRunOf,
} from '../utils/requiredVersionUtils';
import { runnerCheck } from '../utils/runnerUtils';
import { trackedPaths } from '../utils/trackedUtils';
import { unjudgedNoticesOf } from '../utils/unjudgedNoticeUtils';

import {
  EXISTING_MONOREPO,
  EXISTING_NEEDS_TARGET,
  EXISTING_WORKSPACE,
  UPGRADING,
} from './constants';
import { huskyNoticesOf } from './utils/huskyNoticeUtils';
import { importedLintPackages } from './utils/importedUtils';
import {
  keptNoticesOf,
  type KeptRun,
  moveQuestionOf,
} from './utils/keptVersionUtils';
import { leftPluginNoticesOf } from './utils/leftPluginUtils';
import { legacyConfigNoticesOf } from './utils/legacyConfigUtils';
import { oldLintConfigNoticesOf } from './utils/oldLintConfigUtils';
import { playwrightNoticesOf } from './utils/playwrightNoticeUtils';
import { setupNoticesOf } from './utils/setupUtils';

export interface Existing {
  answers: Answered;
  yes: boolean;
  install: boolean;
}

interface Asked {
  planning: Planning;
  // What the user gave or picked; a default a run took unasked is not among it.
  named: Answered;
}

const YARN_SETTINGS = '.yarnrc.yml';

// The directory's where package.json has none that npm takes.
const nameOf = async (root: string): Promise<string> => {
  const text = await readIfPresent(join(root, 'package.json'));
  const name = parsedAs(text, isShare)?.['name'];
  const directoryName = basename(root);

  return isString(name) && isValidProjectName(name) ? name : projectNameOf(directoryName);
};

// A pnpm-workspace.yaml without `packages` holds a single repo's settings.
const isWorkspace = async (root: string): Promise<boolean> => {
  const text = await readIfPresent(join(root, 'package.json'));
  const manifest = parsedAs(text, isShare);
  const written = await readIfPresent(join(root, PNPM_SETTINGS));
  const settings = textOf(written);

  return manifest?.['workspaces'] !== undefined || /^packages:/mu.test(settings);
};

// What pnpm and Yarn read, whichever manager runs create.
const settingsWorldOf = async (root: string): Promise<World> => {
  const settings = await readIfPresent(join(root, PNPM_SETTINGS));
  const yarnrc = await readIfPresent(join(root, YARN_SETTINGS));

  return new Map([[PNPM_SETTINGS, settings], [YARN_SETTINGS, yarnrc]]);
};

// On the manager and the answers the config records.
const recordedPlanning = async (
  { answers, install }: Existing,
  questions: readonly Question[],
  { cwd, printer }: MainDeps,
): Promise<Asked> => {
  const { workspace, catalogOf } = await recordedRead(cwd, questions);

  if (workspace.answers.layout === 'monorepo') {
    throw new Refused(EXISTING_MONOREPO);
  }

  const ignored = questions
    .filter(({ key }) => {
      return Object.hasOwn(answers, key);
    })
    .map(({ flag }) => {
      return `--${flag}`;
    });

  if (ignored.length > 0) {
    printer.notice(`${ignored.join(', ')} not used: the answers are the ones ${CONFIG_PATH} records.`);
  }

  const planning: Planning = {
    raw: {
      ...recordedRawOf(cwd, workspace, workspace.projects),
      install,
    },
    questions,
    catalogOf,
  };
  const asked: Asked = {
    planning,
    named: {},
  };

  return asked;
};

const askedPlanning = async (
  {
    answers,
    yes,
    install,
  }: Existing,
  questions: readonly Question[],
  { cwd, prompter }: MainDeps,
): Promise<Asked> => {
  if (yes && answers.target === undefined) {
    throw new Refused(EXISTING_NEEDS_TARGET);
  }

  const isRefused = await isWorkspace(cwd);

  if (isRefused) {
    throw new Refused(EXISTING_WORKSPACE);
  }

  const host = await hostOf(cwd);

  if (typeof host === 'string') {
    throw new Refused(host);
  }

  const answered = await projectAsk(yes ? defaultsPrompter : prompter, questions, {
    ...answers,
    layout: 'single',
  });
  const target = targetOf(answered);
  const raw: RawAnswers = {
    directory: cwd,
    projects: [{ answered }],
    host,
    install,
  };
  const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, [target]);
  const planning: Planning = {
    raw,
    questions,
    catalogOf,
  };
  const asked: Asked = {
    planning,
    named: yes ? answers : answered,
  };

  return asked;
};

// Brings the single project at `deps.cwd` under the standard, and leaves its source alone.
export const existingRun = async (
  existing: Existing,
  questions: readonly Question[],
  deps: MainDeps,
): Promise<void> => {
  const { cwd } = deps;
  const isRecorded = await entryExists(join(cwd, CONFIG_PATH));
  const { planning: { raw, catalogOf }, named } = isRecorded
    ? await recordedPlanning(existing, questions, deps)
    : await askedPlanning(existing, questions, deps);
  const workspaceName = await nameOf(cwd);

  await projectRun({
    raw: {
      ...raw,
      workspaceName,
    },
    questions,
    catalogOf,
    isYes: existing.yes,
    outlineOf: async (tree, read) => {
      const settings = await settingsWorldOf(cwd);
      const whole = new Map([...settings, ...read]);
      const catalogs = catalogsIn(whole);
      const world = uncataloguedOf(whole, catalogs);
      const { [TYPESCRIPT]: listed } = packagesIn(manifestIn(world));
      const isShared = heldRangeOf(catalogs, TYPESCRIPT, listed) !== undefined;

      runnerCheck(tree, world, 'create --existing');

      const lintConfigs = await lintConfigsReader(cwd);
      const found = await buildConfigsReader(cwd, world);
      const tracked = await trackedPaths(cwd);
      const imported = await importedLintPackages(cwd, world, tracked);
      const sources = sourcesOf(tracked);
      const sourced = sourceRun(tree, sources);
      const tsconfigs = await tsconfigsReader(cwd, sourced);
      const { compiled, unjudged } = await compiledReader(cwd, found, tracked);
      const {
        tree: adapted,
        found: configs,
        builds,
        notices: replaced,
        uncovered,
        calling,
        refused,
      } = tsconfigRun(sourced, found, tsconfigs, tracked, compiled);
      const written = new Map([...found, ...configs]);

      const changesWith = (isTaken: (name: string) => boolean): Change[] => {
        return standardRun(adapted, written, lintConfigs, named, (name) => {
          // A catalog that holds one the setup takes keeps it.
          return isTaken(name) && !(isShared && name === TYPESCRIPT);
        }, builds, imported);
      };

      const changesTaking: ChangesTaking = (taken) => {
        return changesWith((name) => {
          return taken.includes(name);
        });
      };

      const moved = changesWith(() => {
        return true;
      });
      const required = requiredRunOf(world, tree, moved, changesTaking, existing.yes, UPGRADING);
      const {
        changes: kept,
        taken,
        stop,
      } = required;
      const moves = askedMovesOf(world, kept, moved);
      const keptRun: KeptRun = {
        world,
        kept,
        tree,
      };
      const isAsked = moves.length > 0 && !existing.yes;
      const isMoved = isAsked && await confirm(deps.prompter, moveQuestionOf(moves, keptRun, required));

      if (!isMoved && stop !== null) {
        throw new Refused(stop);
      }

      const merged = isMoved ? moved : kept;
      const said = isMoved ? new Set<string>() : new Set(taken);
      const left = isMoved ? [] : [...requiredNoticesOf(required.lines), ...keptNoticesOf(moves, keptRun)];
      const { changes, notices: pinned } = typescriptPinsRun(world, merged, isRefusedTypescript);
      const sourcing = await huskyNoticesOf(cwd, world, changes, tracked);
      const legacy = await legacyConfigNoticesOf(cwd);
      const releaseAge = await releaseAgeNoticesOf(cwd, world, changes);
      const outline: Outline = {
        changes,
        notices: [
          ...left,
          ...pinned,
          ...leftPluginNoticesOf(world, tree, changes),
          ...setupNoticesOf(tree, found, changes),
          ...playwrightNoticesOf(world, changes, tracked),
          ...sourcing,
          ...oldLintConfigNoticesOf(world, tracked),
          ...legacy,
          ...uncovered,
          ...refused,
          ...calling,
          ...unjudgedNoticesOf(unjudged),
          ...manifestNoticesOf(world, merged, said),
          ...emptyGatesOf(adapted, tracked, sources),
          ...releaseAge,
        ],
        replaced,
      };

      return outline;
    },
  }, deps);
};
