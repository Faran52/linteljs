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
import { monorepoCombosOf, targetsOf } from '../../verify-shells/utils/selectionUtils.ts';
import {
  MARKUP_ERRORS,
  type MarkupError,
  PROJECT_NAME,
  SEVERAL,
  SINGLE,
  WIDENED,
} from '../constants.ts';

export interface E2eCase {
  label: string;
  manager: PackageManager;
  // What create is given after the directory name.
  flags: string[];
  // Whether it is one package at the root, on which `sync` follows.
  single: boolean;
  // Whether its app depends on its library.
  links: boolean;
  // Whether `create --add` and `sync` follow.
  grows: boolean;
  // Whether its Playwright suite runs, which takes a browser and one more build.
  browses: boolean;
  // Whether create installs it, and `sync` runs in a fresh CRLF clone after.
  quick: boolean;
  // Staged in its one project, in a target's first case alone.
  markupError: MarkupError | undefined;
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
  const opened = answered.layout === 'single' ? [] : ['--project', PROJECT_NAME];
  const flags = [
    ...flagsFor(questions, answered, 'workspace'),
    ...opened,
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
  const legal = combosOf(questions, catalog, target);
  const combos = monorepoCombosOf(legal);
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
      const wide = index % 2 === 0 ? widened(questions, catalog, answered) : answered;
      const single = index === 0 && SINGLE.pnpm.includes(target);
      const answers: Answered = {
        ...wide,
        layout: single ? 'single' : 'monorepo',
      };
      const e2eCase: E2eCase = {
        label: `${target}-${String(index + 1)}`,
        manager: 'pnpm',
        flags: flagsOf(questions, answers),
        single,
        links: false,
        grows: false,
        browses: browsing.includes(answered),
        quick: false,
        markupError: index === 0 ? MARKUP_ERRORS[target] : undefined,
      };

      return e2eCase;
    });
};

const defaultCases = (targets: readonly string[], manager: PackageManager): E2eCase[] => {
  return targets
    .map((target) => {
      const single = SINGLE[manager].includes(target);
      const layout = single ? ['--layout', 'single'] : [];
      const e2eCase: E2eCase = {
        label: `${target}-defaults`,
        manager,
        flags: [
          '--target',
          target,
          ...layout,
        ],
        single,
        links: false,
        grows: false,
        browses: false,
        quick: false,
        markupError: undefined,
      };

      return e2eCase;
    });
};

// The several projects first, so the longest case never starts last. One target alone runs without them.
export const casesOf = async (manager: PackageManager, target: string | undefined): Promise<E2eCase[]> => {
  const questions = await manifestReader();
  const targets = targetsOf(questions)
    .filter((name) => {
      return target === undefined || name === target;
    });

  if (targets.length === 0) {
    throw new Error(`no target named ${String(target)}`);
  }

  const several: E2eCase = {
    label: 'several-projects',
    manager,
    flags: SEVERAL,
    single: false,
    links: true,
    grows: true,
    browses: true,
    quick: false,
    markupError: undefined,
  };
  const together = target === undefined ? [several] : [];
  const covering = targets
    .map(async (name) => {
      return await coveringCases(questions, name);
    });
  const own = manager === 'pnpm' ? await Promise.all(covering) : [defaultCases(targets, manager)];
  const cases = [
    ...together,
    ...own.flat(),
  ];

  return cases;
};

// One case by its label: a job's own, or a target's defaults as `<target>-quick`.
export const casesNamed = async (manager: PackageManager, label: string): Promise<E2eCase[]> => {
  const questions = await manifestReader();
  const targets = targetsOf(questions);
  const quick = defaultCases(targets, manager)
    .map((item) => {
      const e2eCase: E2eCase = {
        ...item,
        label: item.label.replace(/defaults$/, 'quick'),
        quick: true,
      };

      return e2eCase;
    });
  const own = await casesOf(manager, undefined);
  const named = [...quick, ...own]
    .filter((item) => {
      return item.label === label;
    });

  if (named.length === 0) {
    throw new Error(`no case named ${label} on ${manager}`);
  }

  return named;
};
