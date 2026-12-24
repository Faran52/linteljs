import { uniqBy } from 'es-toolkit';

import { type PackageManager } from '@config/types';

import { answersCheck } from '@choices/check/answers/answersCheck';
import { offersCheck } from '@choices/check/offers/offersCheck';
import { type Catalog, catalogReader } from '@choices/read/catalog/catalogReader';
import {
  type Answered,
  manifestReader,
  type Question,
} from '@choices/read/manifest/manifestReader';
import { answeredAxesOf, combosOf } from '@choices/utils/comboUtils';
import { TEMPLATES_ROOT } from '@disk';

import { coveringSubset } from '../../verify-shells/utils/pairwiseUtils.ts';
import { targetsOf } from '../../verify-shells/utils/selectionUtils.ts';
import {
  EXISTING_TARGET,
  MONOREPO,
  PROJECT_NAME,
  WIDENED,
} from '../constants.ts';
import { BUILT_PROJECT, EXISTING_PROJECT } from '../existing-project/constants.ts';

export interface Adopted {
  files: Readonly<Record<string, string>>;
  // Whether its packages are there before the run, which then asks its own TypeScript.
  isInstalled: boolean;
  // What a script of it runs after, by name.
  scripts: Readonly<Record<string, string>>;
}

export interface E2eCase {
  label: string;
  manager: PackageManager;
  // What create is given after the directory name.
  flags: string[];
  // Whether `create --add` and `sync` follow.
  grows: boolean;
  // The project create never made that `--existing` brings under the standard, in place of a create.
  adopts: Adopted | null;
  // Whether its Playwright suite runs, which takes a browser and one more build.
  browses: boolean;
}

const flagsFor = (questions: readonly Question[], answered: Answered, scope: Question['scope']): string[] => {
  return questions
    .filter((question) => {
      return question.scope === scope;
    })
    .flatMap(({ key, flag }) => {
      const value = answered[key];
      const pair = value === undefined
        ? []
        : [`--${flag}`, [value]
            .flat()
            .join(',')];

      return pair;
    });
};

const flagsOf = (questions: readonly Question[], answered: Answered): string[] => {
  const project = answered.layout === 'monorepo' ? ['--project', PROJECT_NAME] : [];
  const flags = [
    ...flagsFor(questions, answered, 'workspace'),
    ...project,
    ...flagsFor(questions, answered, 'project'),
  ];

  return flags;
};

// Every value of the lists the combos hold at their defaults.
const widened = (questions: readonly Question[], catalog: Catalog, answered: Answered): Answered => {
  const lists: Answered = Object.fromEntries(questions
    .filter(({ key }) => {
      return WIDENED.has(key);
    })
    .map((question) => {
      const offers = offersCheck(catalog, question, answered);
      const entry: [string, string[]] = [question.key, offers];

      return entry;
    }));
  const wide: Answered = {
    ...answered,
    ...lists,
  };

  return answersCheck(questions, catalog, wide);
};

const coveringCases = async (questions: readonly Question[], target: string): Promise<E2eCase[]> => {
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);
  const combos = combosOf(questions, catalog, target);
  const covering = coveringSubset(combos, (answered) => {
    return answeredAxesOf(questions, catalog, answered);
  });

  const suited = covering
    .filter(({ e2e }) => {
      return e2e === 'playwright';
    });
  // One a target, and one a router, since each serves or renders the header its own way.
  const browsing = uniqBy(suited, ({ router }) => {
    return router;
  });

  return covering
    .map((answered, index) => {
      const answers = index % 2 === 0 ? widened(questions, catalog, answered) : answered;
      const e2eCase: E2eCase = {
        label: `${target}-${String(index + 1)}`,
        manager: 'pnpm',
        flags: flagsOf(questions, answers),
        grows: false,
        adopts: null,
        browses: browsing.includes(answered),
      };

      return e2eCase;
    });
};

const defaultCases = (targets: readonly string[], manager: PackageManager): E2eCase[] => {
  return targets
    .map((target) => {
      const e2eCase: E2eCase = {
        label: `${target}-defaults`,
        manager,
        flags: ['--target', target],
        grows: false,
        adopts: null,
        browses: false,
      };

      return e2eCase;
    });
};

// The monorepo first, so the longest case never starts last. One target alone runs no monorepo. One manager takes
// the existing project, last, so no other case changes shard.
export const casesOf = async (manager: PackageManager, target: string | undefined): Promise<E2eCase[]> => {
  const questions = await manifestReader();
  const targets = targetsOf(questions)
    .filter((name) => {
      return target === undefined || name === target;
    });

  if (targets.length === 0) {
    throw new Error(`no target named ${String(target)}`);
  }

  const monorepo: E2eCase = {
    label: 'monorepo',
    manager,
    flags: MONOREPO,
    grows: true,
    adopts: null,
    browses: true,
  };
  const monorepos = target === undefined ? [monorepo] : [];
  const covering = targets
    .map(async (name) => {
      return await coveringCases(questions, name);
    });
  const own = manager === 'pnpm' ? await Promise.all(covering) : [defaultCases(targets, manager)];
  const existing: E2eCase = {
    label: 'existing',
    manager,
    flags: ['--target', EXISTING_TARGET],
    grows: false,
    adopts: {
      files: EXISTING_PROJECT,
      isInstalled: false,
      scripts: { build: 'tsc -b tsconfig.app.json && vite build' },
    },
    browses: false,
  };
  const built: E2eCase = {
    ...existing,
    label: 'existing-built',
    adopts: {
      files: BUILT_PROJECT,
      isInstalled: true,
      scripts: { build: 'tsc -b tsconfig.build.json && vite build' },
    },
  };
  const adopted = manager === 'pnpm' && targets.includes(EXISTING_TARGET) ? [existing, built] : [];
  const cases = [
    ...monorepos,
    ...own.flat(),
    ...adopted,
  ];

  return cases;
};
